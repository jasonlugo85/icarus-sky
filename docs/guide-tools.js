(() => {
  'use strict';
  // Neither tool submits a form, stores answers, nor makes network requests.
  const matcher = document.querySelector('[data-matcher]');
  if (matcher) {
    const router = matcher.querySelector('#router-mac');
    const device = matcher.querySelector('#device-mac');
    const result = matcher.querySelector('[role=status]');
    const addresses = [router, device];
    const normalize = value => {
      const raw = value.trim();
      if (!/^(?:[0-9a-f]{12}|(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}|(?:[0-9a-f]{4}\.){2}[0-9a-f]{4})$/i.test(raw)) return null;
      const mac = raw.replace(/[:.-]/g, '').toUpperCase();
      // Individual stations do not use all-zero or group addresses.
      if (mac === '000000000000' || parseInt(mac.slice(0, 2), 16) % 2 === 1) return null;
      return mac;
    };
    const forgetResult = () => {
      result.textContent = '';
      for (const field of addresses) field.removeAttribute('aria-invalid');
    };
    function compare() {
      forgetResult();
      const [first, second] = addresses.map(field => normalize(field.value));
      if (!first || !second) {
        const field = !first ? router : device;
        field.setAttribute('aria-invalid', 'true');
        field.focus();
        result.textContent = 'Check the ' + (!first ? 'router' : 'device') + ' entry. Use the Wi-Fi address of a single device, with six pairs such as AA:14:27:3F:68:9C. An IP address or network name won’t work.';
        return;
      }
      result.textContent = first === second
        ? 'The addresses match. Check the connection time and device type too. If they fit, give the entry a familiar name in your router app.'
        : 'The addresses differ. Check the current Wi-Fi network and the wireless adapter. A private address can change. A difference alone doesn’t mean a stranger joined.';
    }
    for (const field of addresses) {
      field.addEventListener('input', forgetResult);
      field.addEventListener('keydown', event => {
        if (event.key === 'Enter') compare();
      });
    }
    matcher.querySelector('[data-compare]').addEventListener('click', compare);
    matcher.querySelector('[data-sample]').addEventListener('click', () => {
      router.value = 'AA:14:27:3F:68:9C';
      device.value = 'aa-14-27-3f-68-9c';
      compare();
    });
    const clear = () => {
      forgetResult();
      for (const field of addresses) field.value = '';
    };
    matcher.querySelector('[data-clear]').addEventListener('click', () => { clear(); router.focus(); });
    window.addEventListener('pagehide', clear);
    matcher.hidden = false;
  }
  const reader = document.querySelector('[data-dns-reader]');
  if (reader) {
    const direct = reader.querySelector('#direct-result');
    const normal = reader.querySelector('#default-result');
    const result = reader.querySelector('[role=status]');
    const explanations = {
      'yes-yes': 'Both tests matched. AdGuard Home received the default lookup as well as the direct one. That confirms the usual route for this test only. Individual apps can use a different service.',
      'yes-no': 'Only the direct test matched. Your phone reached AdGuard Home when you picked it. Check that the second test used a new name and the System or Default option. Review Private DNS and VPN settings if it’s still missing.',
      'no-yes': 'Only the default test matched. The usual request reached AdGuard Home. Check the server address you entered for the direct test and repeat that test with a fresh name.',
      'no-no': 'Neither test matched. Confirm you’re on the right Wi-Fi and that AdGuard Home is running. Check log filters, the device address and the time of each test. Repeat the direct test with a fresh name first.'
    };
    function update() {
      result.textContent = explanations[direct.value + '-' + normal.value] ||
        (direct.value || normal.value ? 'Choose the other result to see what the two tests tell you.' : '');
    }
    reader.addEventListener('change', update);
    reader.querySelector('[data-sample]').addEventListener('click', () => {
      direct.value = 'yes';
      normal.value = 'no';
      update();
      result.textContent = 'Example · ' + result.textContent;
    });
    reader.querySelector('[data-clear]').addEventListener('click', () => {
      direct.value = normal.value = '';
      update();
      direct.focus();
    });
    update();
    reader.hidden = false;
  }
})();
