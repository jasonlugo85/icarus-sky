// Run with node scripts/test_checker.cjs [path/to/verify.js]. All files are synthetic.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash, webcrypto } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const { File } = require('node:buffer');

const source = readFileSync(process.argv[2] || resolve(__dirname,
  '../docs/guides/windows/verify.js'), 'utf8');
const fingerprint = bytes => createHash('sha256').update(bytes).digest('hex');

function boot({ direct = true, crypto = webcrypto, sky = fingerprint('sky'), refresh = false, proOnly = false,
  monthly = fingerprint('monthly') } = {}) {
  const events = {};
  const addEventListener = (type, handler) => { events[type] = handler; };
  const panel = { dataset: proOnly ? {proOnly: 'yes'} : {}, hidden: true };
  const input = { addEventListener };
  const next = { hidden: true, addEventListener(name, handler) { events['next-' + name] = handler; },
    get hash() { return this.href; }, removeAttribute(key) { delete this[key]; } };
  const details = { open: false };
  const status = { replaceChildren(...nodes) { this.textContent = nodes.map(n => n.textContent).join(' '); } };
  const text = textContent => ({ textContent });
  const fallback = { hidden: false };
  const ids = {
    'zip-file': input, 'zip-status': status, 'zip-check': panel, 'zip-next': next,
    'zip-fallback': fallback, 'sky-release': text('Sky Preview 12'), 'pro-release': text('Pro Preview 12'),
    'sky-sha256': text(sky), 'pro-sha256': text(fingerprint('pro')),
  };
  if (direct) Object.assign(ids, { 'exe-sha256': text(fingerprint('exe')), 'sky-zip': { closest: () => details } });
  if (refresh) Object.assign(ids, {
    'previous-release': text('Icarus Sky Preview 12 (earlier signed release)'),
    'previous-exe-sha256': text(fingerprint('earlier exe')), 'previous-zip-sha256': text(fingerprint('earlier zip')),
    'monthly-release': text('Icarus Pro Monthly Preview 12'), 'monthly-sha256': text(monthly)
  });
  vm.runInNewContext(source, {
    window: { crypto, File, addEventListener },
    document: { getElementById: id => ids[id] ?? null, createElement: () => ({}), createTextNode: text },
  });
  return {
    panel, next, status, fallback, events, details,
    choose(file) { input.files = [file]; return events.change(); },
    result(expected, target) {
      assert.equal(panel.dataset.result, expected, status.textContent);
      assert.equal(next.hidden, !target);
      assert.equal(next.href, target);
    },
  };
}

test('when Sky is paused only existing Pro packages can reach setup', async () => {
  const ui = boot({proOnly:true, refresh:true});
  for (const [label, name] of [['sky','sky.zip'],['exe','setup.exe'],['earlier exe','setup.exe'],['earlier zip','pro.zip']]) {
    await ui.choose(new File([label], name));
    ui.result('stop');
    assert.match(ui.status.textContent, /paused/);
  }
  for (const [label,target] of [['pro','#pro-setup'], ['monthly','#pro-monthly-setup']]) {
    await ui.choose(new File([label], 'Pro.zip'));
    ui.result('match', target);
  }
});

test('the paused checker rejects a superseded monthly ZIP even with the expected name', async () => {
  const ui = boot({proOnly: true, refresh: true});
  const name = 'Icarus-Pro-Preview-12-Trial-Signed.zip';
  await ui.choose(new File(['old monthly'], name));
  ui.result('stop');
  assert.match(ui.status.textContent, /Start here/);
  await ui.choose(new File(['monthly'], name));
  ui.result('match', '#pro-monthly-setup');
  assert.match(ui.status.textContent, /Extract All.*signature/);
  await ui.choose(new File(['pro'], name));
  ui.result('match', '#pro-setup');
  for (const monthly of ['a', fingerprint('pro')]) {
    const bad = boot({proOnly: true, refresh: true, monthly});
    assert.equal(bad.panel.hidden, true);
    assert.equal(bad.fallback.hidden, false);
  }
});

test('a match links to the steps for the actual edition and file type', async () => {
  const ui = boot();
  assert.equal(ui.panel.hidden, false);
  assert.equal(ui.fallback.hidden, true);
  for (const [bytes, filename, edition, step, target] of [
    ['exe', 'Sky (1).EXE', 'Sky Preview 12', /installer/i, '#start-demo'],
    ['pro', 'Icarus-Pro-Preview-12-Signed.zip', 'Pro Preview 12', /Extract All/, '#pro-setup'],
    ['sky', 'Sky.ZIP', 'Sky Preview 12', /Extract All/, '#sky-zip'],
  ]) {
    await ui.choose(new File([bytes], filename));
    ui.result('match', target);
    assert.ok(ui.status.textContent.includes(edition));
    assert.match(ui.status.textContent, step);
    ui.events['next-click']();
    assert.equal(ui.details.open, target === '#sky-zip');
  }
});

test('the signed refresh distinguishes earlier copies, monthly and lifetime Pro', async () => {
  const ui = boot({ refresh: true });
  for (const [bytes, filename, edition, target] of [
    ['exe', 'Sky.exe', 'Sky Preview 12', '#start-demo'],
    ['sky', 'Sky.zip', 'Sky Preview 12', '#sky-zip'],
    ['earlier exe', 'Sky.exe', 'earlier signed release', '#start-demo'],
    ['earlier zip', 'Sky.zip', 'earlier signed release', '#sky-zip'],
    ['monthly', 'pro.zip', 'Pro Monthly', '#pro-monthly-setup'],
    ['pro', 'pro.zip', 'Pro Preview 12', '#pro-setup'],
  ]) {
    await ui.choose(new File([bytes], filename));
    ui.result('match', target);
    assert.ok(ui.status.textContent.includes(edition));
    ui.events['next-click']();
  }
  for (const [bytes, filename] of [['monthly', 'Pro.exe'], ['earlier exe', 'Sky.zip'], ['different', 'Pro.zip']]) {
    await ui.choose(new File([bytes], filename));
    ui.result('stop');
  }
  assert.equal(boot({refresh: true, monthly: fingerprint('pro')}).panel.hidden, true);
  assert.equal(boot({refresh: true, monthly: 'invalid'}).panel.hidden, true);
});

test('the ZIP-only site still recognizes both editions and rejects EXEs', async () => {
  const ui = boot({ direct: false });
  await ui.choose(new File(['sky'], 'file.zip'));
  ui.result('match', '#start-demo');
  await ui.choose(new File(['pro'], 'file.zip'));
  ui.result('match', '#pro-setup');
  await ui.choose(new File(['exe'], 'file.exe'));
  ui.result('stop');
});

test('invalid or unreadable files never retain a working setup link', async () => {
  const ui = boot();
  for (const file of [
    new File(['altered'], 'file.exe'), new File(['pro'], 'pro.exe'),
    new File(['exe'], 'setup.zip'), new File(['sky'], 'file.sha256'), new File([], 'empty.zip'),
    { name: 'large.zip', size: 128 * 1024 * 1024 + 1, arrayBuffer: () => Buffer.from('sky') },
    { name: 'unreadable.zip', size: 3, arrayBuffer() { throw Error('unreadable'); } },
  ]) {
    await ui.choose(new File(['pro'], 'pro.zip'));
    ui.result('match', '#pro-setup');
    await ui.choose(file);
    ui.result('stop');
  }
});

test('late reads and digests cannot override a newer choice or cancellation', async () => {
  let finishRead, finishDigest;
  const delayed = new Promise(resolve => { finishRead = resolve; });
  const ui = boot();
  const first = ui.choose({ name: 'old.exe', size: 3, arrayBuffer: () => delayed });
  ui.result('busy');
  await ui.choose(new File(['pro'], 'new.zip'));
  finishRead(Buffer.from('exe'));
  await first;
  ui.result('match', '#pro-setup');
  ui.events.pagehide();
  ui.result(undefined);
  assert.equal(ui.status.textContent, '');

  const cancel = boot({ crypto: { subtle: {
    digest: () => new Promise(resolve => { finishDigest = resolve; }),
  } } });
  const pending = cancel.choose({ name: 'sky.exe', size: 3, arrayBuffer: () => Buffer.from('exe') });
  await new Promise(resolve => setImmediate(resolve));
  cancel.events.cancel();
  finishDigest(Buffer.from(fingerprint('exe'), 'hex'));
  await pending;
  cancel.result(undefined);
  assert.equal(cancel.status.textContent, '');
});

test('missing browser support or invalid release data leaves the help message visible', () => {
  for (const options of [{ crypto: null }, { sky: 'bad' }, { sky: fingerprint('pro') }]) {
    const ui = boot(options);
    assert.equal(ui.panel.hidden, true);
    assert.equal(ui.fallback.hidden, false);
  }
});
