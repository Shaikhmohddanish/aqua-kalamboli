/* Bhaveshwar Aqua landing page: lead capture.
 *
 * Sends each enquiry from the browser to LeadRat with the project strings, location and key the current
 * bhaveshwaraqua.com script sends, then opens `thankyou.html`, the page the Google Ads conversion in
 * GTM-KM74PFQF fires on (any URL containing "thankyou.html").
 * Two forms use it: the dialog every price, plan and visit button opens, and the
 * "Get in touch" band above the footer.
 */
(function () {
  'use strict';

  var LEADRAT_ENDPOINT = 'https://connect.leadrat.com/api/v1/integration/Website';
  // Aqua's own LeadRat key, copied from the current bhaveshwaraqua.com source (public there too). Rotate it in LeadRat when convenient.
  var LEADRAT_API_KEY = 'ZTkwNDZkMjEtZDliYi00NjIxLWExYTUtMTU4NTNjYWU1MGM2';
  // The strings LeadRat receives from the current Aqua site today (no leading spaces).
  var PROJECT = 'Bhaveshwar Aqua';
  var SUBSOURCE = 'Bhaveshwar Aqua Website';
  var LOCATION = 'Kalamboli Sector 12, Roadpali';

  var TRACK_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid'];
  // The client's rule (16 Dec 2026): the popup opens 5 s after the page loads, then 30 s after every close, until a lead is sent.
  var POPUP_FIRST_MS = 5000;
  var POPUP_AGAIN_MS = 30000;
  var LEAD_KEY = 'aqua_lead';
  var THANK_YOU_URL = 'thankyou.html';
  var SALES_PHONE = '+91 70301 07060';
  var SALES_TEL = 'tel:+917030107060';

  var store = (function () {
    try {
      var s = window.sessionStorage;
      s.setItem('aqua_probe', '1');
      s.removeItem('aqua_probe');
      return s;
    } catch (e) {
      return null;
    }
  })();
  function get(key) { return store ? store.getItem(key) : null; }
  function set(key, value) { if (store) store.setItem(key, value); }

  // 1. Keep the ad tracking values for the whole visit; an empty value never overwrites a stored one.
  var params = new URLSearchParams(window.location.search);
  TRACK_KEYS.forEach(function (key) {
    var value = params.get(key);
    if (value) set(key, value);
  });

  initContactChrome();
  var forms = [];
  document.querySelectorAll('form[data-lead-form]').forEach(function (form) { forms.push(wireForm(form)); });

  // 2. The dialog, opened by any [data-lead] control with its own title, source and BHK.
  var dialog = document.getElementById('lead-dialog');
  if (dialog && typeof dialog.showModal === 'function') initDialog(dialog);

  function initDialog(dialog) {
    var form = dialog.querySelector('form');
    var titleEl = document.getElementById('lead-title');
    var bhkInputs = form.querySelectorAll('input[name="bhk"]');
    var defaultTitle = titleEl.textContent;
    var reset = forms.filter(function (f) { return f.form === form; })[0].reset;
    var opener = null;

    function openLead(options) {
      if (dialog.open) return;
      titleEl.textContent = options.title || defaultTitle;
      form.setAttribute('data-source', options.source || 'unknown');
      Array.prototype.forEach.call(bhkInputs, function (radio) {
        radio.checked = Boolean(options.bhk) && radio.value === options.bhk;
      });
      reset();
      dialog.showModal();
      form.elements.namedItem('name').focus();
    }

    document.addEventListener('click', function (event) {
      var trigger = event.target.closest('[data-lead]');
      if (!trigger) return;
      event.preventDefault();
      opener = trigger;
      openLead({
        title: trigger.getAttribute('data-title'),
        source: trigger.getAttribute('data-lead'),
        bhk: trigger.getAttribute('data-bhk')
      });
    });

    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close(); // a click on the backdrop
    });
    dialog.querySelector('[data-close]').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('close', function () {
      if (opener && document.body.contains(opener)) opener.focus();
      opener = null;
      scheduleInvite(POPUP_AGAIN_MS); // closed without sending: the invitation comes back 30 s later
    });

    // 3. The timed invitation (the client's rule): it opens 5 s after the page loads and again 30 s after every
    //    close, until the visitor sends a lead. It never opens over another dialog or while someone is typing in
    //    a form; then it looks again 5 s later.
    var inviteTimer = null;
    function scheduleInvite(delay) {
      window.clearTimeout(inviteTimer);
      if (!store || get(LEAD_KEY)) return;
      inviteTimer = window.setTimeout(function () {
        var typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('form');
        if (typing || document.querySelector('dialog[open]')) { scheduleInvite(POPUP_FIRST_MS); return; }
        opener = document.activeElement;
        openLead({ title: 'Pre-register for the best offers', source: 'auto-popup' });
      }, delay);
    }
    scheduleInvite(POPUP_FIRST_MS);
  }

  // 4. One form: validation on blur once typed in, then live while wrong; send on submit.
  function wireForm(form) {
    var nameInput = form.elements.namedItem('name');
    var mobileInput = form.elements.namedItem('mobile');
    var submitBtn = form.querySelector('button[type="submit"]');
    var submitLabel = submitBtn.querySelector('[data-label]');
    var submitText = submitLabel.textContent;
    var formError = form.querySelector('[data-form-error]');
    var sending = false;

    function checkName() {
      var value = nameInput.value.trim();
      if (!value) return 'Enter your name, so our team knows who to ask for.';
      var letters = value.match(/[A-Za-z]/g) || [];
      if (letters.length < 2 || /[^A-Za-z .'-]/.test(value)) return 'Write your name in letters, at least two of them.';
      return '';
    }

    function checkMobile() {
      var digits = normaliseMobile(mobileInput.value);
      if (!digits) return 'Enter your 10-digit mobile number.';
      if (!/^[6-9]\d{9}$/.test(digits)) return 'That does not look like an Indian mobile number. Check the 10 digits after +91.';
      return '';
    }

    function showFieldError(input, message) {
      var help = document.getElementById(input.getAttribute('aria-describedby'));
      help.textContent = message;
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }

    function reset() {
      [nameInput, mobileInput].forEach(function (input) {
        showFieldError(input, '');
        delete input.dataset.touched;
      });
      formError.textContent = '';
    }

    [[nameInput, checkName], [mobileInput, checkMobile]].forEach(function (pair) {
      var input = pair[0];
      var check = pair[1];
      input.addEventListener('input', function () {
        input.dataset.touched = '1';
        if (input.getAttribute('aria-invalid') === 'true') showFieldError(input, check());
      });
      input.addEventListener('blur', function () {
        if (input.dataset.touched) showFieldError(input, check());
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (sending) return;
      formError.textContent = '';
      var nameMessage = checkName();
      var mobileMessage = checkMobile();
      showFieldError(nameInput, nameMessage);
      showFieldError(mobileInput, mobileMessage);
      if (nameMessage) { nameInput.focus(); return; }
      if (mobileMessage) { mobileInput.focus(); return; }
      send();
    });

    // 5. Send: the LeadRat payload, field for field, with Aqua's project strings and location.
    function send() {
      var checked = form.querySelector('input[name="bhk"]:checked');
      var bhk = checked ? checked.value : '';
      var now = new Date();
      var extra = {
        source: SUBSOURCE,
        formName: form.getAttribute('data-source') || 'unknown',
        enquiryType: bhk
      };
      TRACK_KEYS.forEach(function (key) { extra[key] = get(key) || params.get(key) || ''; });
      extra.pageUrl = window.location.href;

      var payload = {
        name: nameInput.value.trim(),
        state: 'Maharashtra',
        city: 'Navi Mumbai',
        location: LOCATION,
        budget: '',
        notes: bhk ? 'Interested in ' + bhk : '',
        email: '',
        countryCode: '91',
        mobile: normaliseMobile(mobileInput.value),
        project: PROJECT,
        property: 'Flat',
        leadExpectedBudget: '',
        propertyType: 'Residential',
        submittedDate: pad(now.getDate()) + '-' + pad(now.getMonth() + 1) + '-' + String(now.getFullYear()).slice(-2),
        submittedTime: pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()),
        LeadId: '',
        subsource: SUBSOURCE,
        leadStatus: 'Website Enquiry',
        callRecordingUrl: '',
        scheduledDate: '',
        additionalProperties: extra
      };

      setSending(true);
      fetch(LEADRAT_ENDPOINT, {
        method: 'POST',
        headers: { 'API-Key': LEADRAT_API_KEY, 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify([payload])
      })
        .then(function (response) {
          if (!response.ok) throw new Error('LeadRat answered ' + response.status);
          set(LEAD_KEY, '1');
          document.cookie = 'redirectCookie=enquire; path=/; max-age=86400; SameSite=Lax';
          window.location.href = THANK_YOU_URL;
        })
        .catch(function () {
          setSending(false);
          showSendError();
        });
    }

    function setSending(on) {
      sending = on;
      submitBtn.setAttribute('aria-busy', on ? 'true' : 'false');
      submitLabel.textContent = on ? 'Sending' : submitText;
    }

    function showSendError() {
      formError.textContent = 'That did not go through. Try again, or call ';
      var link = document.createElement('a');
      link.href = SALES_TEL;
      link.textContent = SALES_PHONE;
      formError.appendChild(link);
      formError.appendChild(document.createTextNode('.'));
      submitBtn.focus();
    }

    return { form: form, reset: reset };
  }

  function normaliseMobile(raw) {
    var digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
    else if (digits.length === 11 && digits.charAt(0) === '0') digits = digits.slice(1);
    return digits;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // 6. The WhatsApp button and the phone bar show at once. If an element marked [data-hero-actions] is on the
  //    page (none is today), they wait until it has scrolled away, so neither covers it.
  function initContactChrome() {
    var chrome = document.querySelectorAll('.wa, .dock, .side-tab');
    var actions = document.querySelector('[data-hero-actions]');
    if (!chrome.length) return;
    function toggle(on) { chrome.forEach(function (el) { el.classList.toggle('is-shown', on); }); }
    if (!actions || !('IntersectionObserver' in window)) { toggle(true); return; }
    new IntersectionObserver(function (entries) { toggle(!entries[0].isIntersecting); }).observe(actions);
  }
})();
