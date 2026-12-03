/* HL Audit on the site: only the frame (2 December 2026, task `hl-account-tool`). The account is read and drawn by the
   component HLAccount that phisys.app serves (`hl_account.js`, the same file as the HL Audit window of Phisys): one code,
   so the site and Phisys show the same numbers in the same order. This file only wires the address box to it.
   Opening the page with no address in the link reads one public vault as the example, and does not count it as a
   visitor's audit. The example is a vault that trades from its own address (Gio, 2 December 2026, on HLP: «trova un
   account più interessante, questo ha 0 positions, orders, trades»; HLP trades through sub-accounts, so its parent shows
   none): an open position, resting orders, trades that close, costs, a year of months, and few enough fills to read in
   seconds. Read on 2 December 2026 over the open vaults in profit: a vault that only scales in and out shows one trade in
   10,000 fills (Long HYPE & BTC | Short Garbage), and one with more than 10,000 fills keeps a first visitor a minute on
   «Reading the fills» (22Cap, 65 s). A vault says its own name, so the line under the box names none. */
(function () {
  'use strict';
  var EXAMPLE = '0x0e008684ae576f280c5426a89d3f5e1da1fc7398';   // Akka Hyper AI, a public vault since November 2025
  var ADDR = /^0x[0-9a-fA-F]{40}$/;
  var form = document.getElementById('audit-form'), input = document.getElementById('audit-addr');
  var step = document.getElementById('audit-step'), host = document.getElementById('audit-view');
  function track(name, data) { try { if (window.umami) window.umami.track(name, data); } catch (e) { /* counting is optional */ } }

  function start() {
    if (!window.HLAccount || !host) {
      step.textContent = 'The audit could not load from phisys.app. Try again in a minute.';
      return;
    }
    // Share on X (3 December 2026): the component draws the card with the header's logo; phisys.app keeps it under a short
    // link that X previews and that opens this account's audit here
    var logo = document.querySelector('.logo svg');
    var view = window.HLAccount.mount(host, {
      empty: 'Paste a Hyperliquid address above to audit it: its curve, trades, costs, positions and resting orders.',
      onError: function (e) { if (e) step.textContent = String(e); },
      share: { logo: logo ? logo.outerHTML : '', onShare: function () { track('audit_share'); } }
    });
    function read(addr, example) {
      if (!example) track('audit_run');
      step.textContent = example ? 'An example: a public vault on Hyperliquid, read live. Paste any address above to audit it.' : '';
      view.load(addr.toLowerCase());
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
