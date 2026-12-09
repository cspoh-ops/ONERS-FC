// ============ MOBILE NAV ============
document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      nav.classList.toggle('open');
    });
  }
  document.querySelectorAll('.has-dropdown > a').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (window.innerWidth <= 900) {
        e.preventDefault();
        link.parentElement.classList.toggle('open');
      }
    });
  });

  // ============ SQUAD FILTER ============
  var filterBtns = document.querySelectorAll('.filter-bar button');
  var playerCards = document.querySelectorAll('.player-card');
  var emptyState = document.querySelector('.empty-state');
  if (filterBtns.length && playerCards.length) {
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var pos = btn.getAttribute('data-filter');
        var visibleCount = 0;
        playerCards.forEach(function (card) {
          var match = pos === 'all' || card.getAttribute('data-position') === pos;
          card.style.display = match ? '' : 'none';
          if (match) visibleCount++;
        });
        if (emptyState) emptyState.style.display = visibleCount === 0 ? 'block' : 'none';
      });
    });
  }

  // ============ FIXTURES MONTH TABS ============
  var monthBtns = document.querySelectorAll('.month-tabs button');
  var monthGroups = document.querySelectorAll('.fixture-month-group');
  if (monthBtns.length && monthGroups.length) {
    monthBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        monthBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var month = btn.getAttribute('data-month');
        monthGroups.forEach(function (grp) {
          grp.style.display = (month === 'all' || grp.getAttribute('data-month') === month) ? '' : 'none';
        });
      });
    });
  }

  // ============ COUNTDOWN TIMER ============
  var countdownEl = document.querySelector('.countdown');
  if (countdownEl) {
    var target = new Date(countdownEl.getAttribute('data-target')).getTime();
    var dEl = countdownEl.querySelector('.cd-days strong');
    var hEl = countdownEl.querySelector('.cd-hours strong');
    var mEl = countdownEl.querySelector('.cd-mins strong');
    var sEl = countdownEl.querySelector('.cd-secs strong');

    function tick() {
      var now = new Date().getTime();
      var diff = target - now;
      if (diff <= 0) {
        countdownEl.innerHTML = '<div><strong>KICK OFF!</strong></div>';
        clearInterval(timer);
        return;
      }
      var days = Math.floor(diff / (1000 * 60 * 60 * 24));
      var hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      var mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      var secs = Math.floor((diff % (1000 * 60)) / 1000);
      if (dEl) dEl.textContent = days;
      if (hEl) hEl.textContent = String(hours).padStart(2, '0');
      if (mEl) mEl.textContent = String(mins).padStart(2, '0');
      if (sEl) sEl.textContent = String(secs).padStart(2, '0');
    }
    tick();
    var timer = setInterval(tick, 1000);
  }

  // ============ SQUAD CAROUSEL (homepage) ============
  document.querySelectorAll('.squad-carousel-track').forEach(function (track) {
    // Fisher–Yates shuffle, re-run in the visitor's own browser on every
    // page load so a different four players lead the carousel each time.
    var cards = Array.prototype.slice.call(track.children);
    for (var i = cards.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = cards[i]; cards[i] = cards[j]; cards[j] = tmp;
    }
    cards.forEach(function (card) { track.appendChild(card); });
  });
  document.querySelectorAll('.squad-carousel').forEach(function (carousel) {
    var track = carousel.querySelector('.squad-carousel-track');
    var prevBtn = carousel.querySelector('.carousel-arrow.prev');
    var nextBtn = carousel.querySelector('.carousel-arrow.next');
    if (!track || !prevBtn || !nextBtn) return;

    function step() {
      var card = track.querySelector('.squad-tease');
      var gap = 14;
      return card ? card.getBoundingClientRect().width + gap : 300;
    }
    nextBtn.addEventListener('click', function () {
      if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 5) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        track.scrollBy({ left: step(), behavior: 'smooth' });
      }
    });
    prevBtn.addEventListener('click', function () {
      if (track.scrollLeft <= 5) {
        track.scrollTo({ left: track.scrollWidth, behavior: 'smooth' });
      } else {
        track.scrollBy({ left: -step(), behavior: 'smooth' });
      }
    });
  });

  // ============ CONTACT FORM (live submission via Web3Forms) ============
  var bookingForm = document.querySelector('#booking-form');
  if (bookingForm) {
    var statusBox = bookingForm.querySelector('.form-status');
    bookingForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var submitBtn = bookingForm.querySelector('button[type="submit"]');
      var accessKey = bookingForm.querySelector('[name="access_key"]').value;

      if (!accessKey || accessKey === 'YOUR_WEB3FORMS_ACCESS_KEY') {
        // Fallback: no key configured yet, hand off to the visitor's email app instead
        var name = bookingForm.querySelector('[name="name"]').value;
        var email = bookingForm.querySelector('[name="email"]').value;
        var phone = bookingForm.querySelector('[name="phone"]').value;
        var programme = bookingForm.querySelector('[name="programme"]').value;
        var message = bookingForm.querySelector('[name="message"]').value;
        var body = [
          'Name: ' + name,
          'Email: ' + email,
          'Phone: ' + phone,
          'Programme: ' + programme,
          '',
          message
        ].join('%0D%0A');
        var subject = encodeURIComponent('ONERS FC Academy — Training Enquiry');
        window.location.href = 'mailto:admin@onersfc.com?subject=' + subject + '&body=' + body;
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';

      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(bookingForm)))
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (statusBox) {
            statusBox.style.display = 'block';
            if (data.success) {
              statusBox.className = 'form-status ok';
              statusBox.textContent = "Your enquiry has been submitted successfully!";
              bookingForm.reset();
            } else {
              statusBox.className = 'form-status err';
              statusBox.textContent = 'Something went wrong sending that. Please try again or email us directly.';
            }
          }
        })
        .catch(function () {
          if (statusBox) {
            statusBox.style.display = 'block';
            statusBox.className = 'form-status err';
            statusBox.textContent = 'Something went wrong sending that. Please try again or email us directly.';
          }
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Enquiry';
        });
    });
  }
});
