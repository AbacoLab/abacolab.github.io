/* HL Audit on the site: only the frame (2 December 2026, task `hl-account-tool`). The account is read and drawn by the
   component HLAccount that phisys.app serves (`hl_account.js`, the same file as the HL Audit window of Phisys): one code,
   so the site and Phisys show the same numbers in the same order. This file only wires the address box to it.
   Opening the page with no address in the link reads HLP, Hyperliquid's own vault, as the example, and does not count it
   as a visitor's audit. */
(function () {
  'use strict';
  var EXAMPLE = '0xdfc24b077bc1425ad1dea75bcb6f8158e10df303';   // HLP, Hyperliquid's own vault
  var ADDR = /^0x[0-9a-fA-F]{40}$/;
  var form = document.getElementById('audit-form'), input = document.getElementById('audit-addr');
  var step = document.getElementById('audit-step'), host = document.getElementById('audit-view');
  function track(name, data) { try { if (window.umami) window.umami.track(name, data); } catch (e) { /* counting is optional */ } }

  function start() {
    if (!window.HLAccount || !host) {
      step.textContent = 'The audit could not load from phisys.app. Try again in a minute.';
      return;
    }
    var view = window.HLAccount.mount(host, {
      empty: 'Paste a Hyperliquid address above to audit it: its curve, trades, costs, positions and resting orders.',
      onError: function (e) { if (e) step.textContent = String(e); }
    });
    function read(addr, example) {
      if (!example) track('audit_run');
      step.textContent = example ? 'This is HLP, Hyperliquid’s own vault, as an example. Paste any address above to read it.' : '';
      view.load(addr.toLowerCase(), example ? 'HLP, Hyperliquid’s own vault' : undefined);
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = input.value.trim();
      if (!ADDR.test(v)) { step.textContent = 'An address is 0x followed by 40 letters and digits.'; input.focus(); return; }
      try { history.replaceState(null, '', '?address=' + v.toLowerCase()); } catch (err) { /* not essential */ }
      read(v, false);
    });
    var q = new URLSearchParams(location.search).get('address');
    if (q && ADDR.test(q)) { input.value = q; read(q, false); } else read(EXAMPLE, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
