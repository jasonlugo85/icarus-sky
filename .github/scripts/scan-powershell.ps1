#Requires -Version 7.4
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $SourceRoot,
    [Parameter(Mandatory)] [string] $AnalyzerPackage,
    [Parameter(Mandatory)] [string] $SarifOut
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$VerbosePreference = 'SilentlyContinue'

$analyzerVersion = '1.25.0'
$analyzerSha256 = '14e634c828eb98efb9f40b2918ba90f139ed5eccdf663a2a747736d996995d60'
$ruleTitles = [ordered]@{
    PSAvoidUsingAllowUnencryptedAuthentication = 'Avoid passing authentication over an unencrypted connection.'
    PSAvoidUsingBrokenHashAlgorithms = 'Avoid a broken hash algorithm for security-relevant use.'
    PSAvoidUsingConvertToSecureStringWithPlainText = 'Review the conversion of plaintext to a secure string.'
    PSAvoidUsingInvokeExpression = 'Review execution of a command constructed from text.'
    PSAvoidUsingPlainTextForPassword = 'Review a password parameter that accepts plaintext.'
    PSAvoidUsingUsernameAndPasswordParams = 'Review the separate username and password parameters.'
    PSAvoidUsingEmptyCatchBlock = 'Review an error handler that can discard a failed operation.'
    PSPossibleIncorrectUsageOfRedirectionOperator = 'Review a redirection that may have been intended as a comparison.'
}
$ruleNames = [string[]] $ruleTitles.Keys
$stage = 'validating paths'
$moduleDirectory = $null
$summary = $null

try {
    $rootItem = Get-Item -LiteralPath $SourceRoot
    $packageItem = Get-Item -LiteralPath $AnalyzerPackage
    if ($rootItem -isnot [IO.DirectoryInfo] -or ($rootItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'The source root must be a regular directory.'
    }
    if ($packageItem -isnot [IO.FileInfo] -or
        ($packageItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
        $packageItem.Length -ne 14658674) {
        throw 'The analyzer package is not the pinned archive.'
    }
    $rootPath = $rootItem.FullName
    $outPath = [IO.Path]::GetFullPath($SarifOut, $PWD.ProviderPath)
    $relativeOutput = [IO.Path]::GetRelativePath($rootPath, $outPath)
    if (($relativeOutput -notmatch '^\.\.([/\\]|$)' -and -not [IO.Path]::IsPathRooted($relativeOutput)) -or
        [IO.Path]::GetExtension($outPath) -cne '.sarif' -or [IO.File]::Exists($outPath)) {
        throw 'The report must be a new SARIF file outside the source root.'
    }
    $scripts = @(Get-ChildItem -LiteralPath $rootPath -Recurse -File -Filter '*.ps1' -Force |
        Where-Object { -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) } |
        Sort-Object FullName)
    if ($scripts.Count -eq 0) {
        throw 'The extracted release contains no PowerShell scripts.'
    }

    $stage = 'verifying the pinned Microsoft analyzer package'
    $packageBytes = [IO.File]::ReadAllBytes($packageItem.FullName)
    $actualSha256 = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($packageBytes))
    if ($actualSha256 -ne $analyzerSha256) {
        throw 'The analyzer package SHA-256 differs from the pinned digest.'
    }

    $stage = 'loading the pinned Microsoft analyzer'
    if (Get-Module -Name PSScriptAnalyzer) {
        throw 'Run the scan in a fresh PowerShell process.'
    }
    $moduleDirectory = [IO.Directory]::CreateTempSubdirectory('icarus-psscriptanalyzer-')
    $packageStream = [IO.MemoryStream]::new($packageBytes, $false)
    try {
        $packageZip = [IO.Compression.ZipArchive]::new($packageStream)
        try {
            [IO.Compression.ZipFileExtensions]::ExtractToDirectory($packageZip, $moduleDirectory.FullName)
        }
        finally {
            $packageZip.Dispose()
        }
    }
    finally {
        $packageStream.Dispose()
    }
    $moduleManifest = Join-Path $moduleDirectory.FullName 'PSScriptAnalyzer.psd1'
    $module = Import-Module -Name $moduleManifest -RequiredVersion $analyzerVersion -PassThru -WarningAction Stop
    if ($module.ModuleBase -ne $moduleDirectory.FullName -or $module.Version.ToString() -ne $analyzerVersion) {
        throw 'The imported module does not match the verified analyzer.'
    }
    $installedRuleNames = @(PSScriptAnalyzer\Get-ScriptAnalyzerRule | ForEach-Object RuleName)
    if (@($ruleNames | Where-Object { $_ -notin $installedRuleNames }).Count -ne 0) {
        throw 'An expected built-in rule is missing.'
    }

    $stage = 'scanning the released PowerShell syntax and rules'
    $descriptors = [ordered]@{}
    $results = [Collections.Generic.List[object]]::new()
    $parseErrors = 0
    foreach ($script in $scripts) {
        $source = [IO.File]::ReadAllText($script.FullName)
        if ([string]::IsNullOrWhiteSpace($source)) {
            continue
        }
        # PowerShell can resolve modules and DSC resources while parsing.
        # Deny dependency-loading syntax before handing script text to the parser.
        $guardText = [regex]::Replace($source, '(?s)<#.*?#>', ' ')
        $guardText = [regex]::Replace($guardText, '\x60(?:\r\n|\n|\r)?', '')
        if ($guardText -match '(?im)\busing\s+(?:module|assembly)\b|^\s*#requires\b[^\r\n]*-modules?\b|\bImport-DscResource\b|(?:^|[;{}])\s*configuration\s') {
            throw 'The release contains dependency-loading syntax requiring an isolated parser.'
        }
        $relativePath = [IO.Path]::GetRelativePath($rootPath, $script.FullName)
        $pathParts = $relativePath.Split([IO.Path]::DirectorySeparatorChar)
        $uri = ($pathParts | ForEach-Object { [uri]::EscapeDataString($_) }) -join '/'
        $diagnostics = @(PSScriptAnalyzer\Invoke-ScriptAnalyzer -ScriptDefinition $source -IncludeRule $ruleNames `
            -IncludeSuppressed -WarningAction Stop -InformationAction Ignore)

        foreach ($diagnostic in $diagnostics) {
            $id = [string] $diagnostic.RuleName
            $severity = [string] $diagnostic.Severity
            $level = switch ($severity) {
                'ParseError' { 'error' }
                'Error' { 'error' }
                'Warning' { 'warning' }
                'Information' { 'note' }
                default { throw 'The analyzer reported an unexpected diagnostic severity.' }
            }
            if ($severity -eq 'ParseError') {
                if ($id -notmatch '^[A-Za-z0-9_.-]{1,100}$') {
                    throw 'The parser returned an invalid error identifier.'
                }
                $id = "PowerShell.Parse.$id"
                $message = 'PowerShell reported a syntax error. Review the rule ID and source location.'
                $parseErrors++
            }
            else {
                if (-not $ruleTitles.Contains($id)) {
                    throw 'The analyzer returned a rule outside the reviewed set.'
                }
                $message = $ruleTitles[$id]
            }
            $extent = $diagnostic.Extent
            if ($null -eq $extent -or $extent.StartLineNumber -lt 1 -or $extent.StartColumnNumber -lt 1) {
                throw 'The analyzer returned a diagnostic without a valid location.'
            }
            if (-not $descriptors.Contains($id)) {
                $descriptors[$id] = [ordered]@{
                    id = $id
                    shortDescription = @{ text = $message }
                    defaultConfiguration = @{ level = $level }
                }
            }
            $results.Add([ordered]@{
                ruleId = $id
                level = $level
                message = @{ text = $message }
                locations = @(@{
                    physicalLocation = @{
                        artifactLocation = @{ uri = $uri }
                        region = @{ startLine = $extent.StartLineNumber; startColumn = $extent.StartColumnNumber }
                    }
                })
            })
        }
    }

    $stage = 'writing the SARIF report'
    $report = [ordered]@{
        '$schema' = 'https://json.schemastore.org/sarif-2.1.0.json'
        version = '2.1.0'
        runs = @([ordered]@{
            tool = @{ driver = @{
                name = 'PSScriptAnalyzer'
                version = $analyzerVersion
                informationUri = 'https://github.com/PowerShell/PSScriptAnalyzer'
                rules = @($descriptors.Values)
            } }
            automationDetails = @{ id = 'published-windows/powershell/' }
            results = $results.ToArray()
        })
    }
    $reportJson = ConvertTo-Json -InputObject $report -Depth 16
    $reportFile = [IO.File]::Open($outPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
    try {
        $reportBytes = [Text.Encoding]::UTF8.GetBytes($reportJson + "`n")
        $reportFile.Write($reportBytes, 0, $reportBytes.Length)
    }
    finally {
        $reportFile.Dispose()
    }
    $summary = [ordered]@{ files = $scripts.Count; findings = $results.Count; syntaxErrors = $parseErrors }
}
catch {
    [Console]::Error.WriteLine("PowerShell release scan failed while $stage.")
    exit 1
}
finally {
    if ($null -ne $moduleDirectory) {
        Remove-Module -Name PSScriptAnalyzer -ErrorAction SilentlyContinue
        # Windows can keep the loaded module assemblies open until this process exits.
        try { $moduleDirectory.Delete($true) }
        catch [IO.IOException] { }
        catch [UnauthorizedAccessException] { }
    }
}

[Console]::WriteLine((ConvertTo-Json -InputObject $summary -Compress))
