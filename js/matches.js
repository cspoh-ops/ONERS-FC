(function () {
  var data = window.ONERS_MATCHES;
  var listEl = document.getElementById('matchList');
  if (!data || !listEl) return;
  var ms = data.matches || [];
  var MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  var MONFULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var DAY = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  var view = listEl.getAttribute('data-results-only') ? 'results' : 'all', comp = 'all';

  function isUs(n) { return /oners/i.test(n); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function played(m) { return m.hs !== null && m.hs !== undefined && m.as !== null && m.as !== undefined; }
  function label(m) { return m.competition + (m.stage ? ' · ' + m.stage : ''); }
  function parts(m) { var p = m.date.split('-'); return { y: +p[0], m: +p[1] - 1, d: +p[2] }; }
  function result(m) {
    if (!played(m)) return null;
    var us = isUs(m.home) ? m.hs : m.as, them = isUs(m.home) ? m.as : m.hs;
    if (us === them) {
      if (m.note) { var mm = m.note.match(/(\d+)-(\d+)/); if (mm) return (isUs(m.home) ? +mm[1] > +mm[2] : +mm[1] < +mm[2]) ? 'W' : 'L'; }
      return 'D';
    }
    return us > them ? 'W' : 'L';
  }
  function timeText(m) {
    if (!m.date) return 'Date TBC';
    var p = parts(m), dow = DAY[new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay()];
    if (!m.time) return dow;
    var h = +m.time.slice(0, 2), mi = m.time.slice(3);
    return dow + ', ' + ((h % 12) || 12) + ':' + mi + (h >= 12 ? ' PM' : ' AM');
  }
  function row(m) {
    var r = result(m), up = !played(m);
    var dayHtml = m.date ? '<span class="fd-day">' + ('0' + parts(m).d).slice(-2) + '</span><span class="fd-mon">' + MON[parts(m).m] + ' ' + String(parts(m).y).slice(2) + '</span>'
                         : '<span class="fd-day">TBC</span><span class="fd-mon">&nbsp;</span>';
    var mid = up ? '<div class="fixture-score">VS</div>' : '<div class="fixture-score">' + m.hs + ' - ' + m.as + '</div>';
    var badge = up ? '<span class="fixture-badge upcoming">Upcoming</span>'
                   : '<span class="fixture-badge">' + ({W:'Win',D:'Draw',L:'Loss'}[r]) + '</span>';
    var cls = 'fixture-row' + (r ? ' is-' + r.toLowerCase() : '');
    return '<div class="' + cls + '"><div class="fixture-date">' + dayHtml + '</div>' +
      '<div class="fixture-teams"><span class="ft-name' + (isUs(m.home) ? ' us' : '') + '">' + esc(m.home) + '</span>' + mid +
      '<span class="ft-name' + (isUs(m.away) ? ' us' : '') + '">' + esc(m.away) + '</span></div>' +
      '<div class="fixture-time">' + esc(timeText(m)) + '</div>' + badge +
      '<span class="fixture-comp">' + esc(label(m)) + (m.note ? ' &middot; ' + esc(m.note) : '') + (m.venue ? ' &middot; ' + esc(m.venue) : '') + '</span></div>';
  }
  function stats(list) {
    var w = 0, d = 0, l = 0, gf = 0, ga = 0, p = 0;
    list.forEach(function (m) {
      if (!played(m)) return;
      p++; var r = result(m); if (r === 'W') w++; else if (r === 'D') d++; else l++;
      gf += isUs(m.home) ? m.hs : m.as; ga += isUs(m.home) ? m.as : m.hs;
    });
    var items = [['Played', p], ['Won', w], ['Drawn', d], ['Lost', l], ['Goals For', gf], ['Goals Against', ga]];
    document.getElementById('matchStats').innerHTML = items.map(function (i) { return '<div class="ms"><strong>' + i[1] + '</strong><span>' + i[0] + '</span></div>'; }).join('');
  }
  function render() {
    var list = ms.filter(function (m) { return comp === 'all' || m.competition === comp; });
    stats(list);
    var up = list.filter(function (m) { return !played(m); }).sort(function (a, b) {
      return (a.date || '9999') < (b.date || '9999') ? -1 : (a.date || '9999') > (b.date || '9999') ? 1 : (a.time < b.time ? -1 : 1);
    });
    var res = list.filter(played).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var html = '';
    if (view !== 'results') {
      html += '<div class="match-group-title">Upcoming Fixtures</div>';
      html += up.length ? up.map(row).join('') : '<div class="match-empty">No upcoming fixtures right now.</div>';
    }
    if (view !== 'upcoming') {
      if (!listEl.getAttribute('data-results-only')) html += '<div class="match-group-title" style="margin-top:44px;">Results</div>';
      var cur = '';
      if (!res.length) html += '<div class="match-empty">No results yet.</div>';
      res.forEach(function (m) {
        var key = parts(m).y + '-' + parts(m).m;
        if (key !== cur) { cur = key; html += '<div class="match-group-title" style="font-size:.85rem;border-bottom-color:#D5DAE8;margin-top:22px;">' + MONFULL[parts(m).m] + ' ' + parts(m).y + '</div>'; }
        html += row(m);
      });
    }
    listEl.innerHTML = html;
  }

  var sel = document.getElementById('matchComp');
  var comps = [], seen = {};
  ms.slice().sort(function (a, b) { return (b.date || '9999') < (a.date || '9999') ? -1 : 1; }).forEach(function (m) { if (!seen[m.competition]) { seen[m.competition] = 1; comps.push(m.competition); } });
  sel.innerHTML = '<option value="all">All competitions</option>' + comps.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
  sel.addEventListener('change', function () { comp = sel.value; render(); });
  document.querySelectorAll('#matchView button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#matchView button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active'); view = b.getAttribute('data-view'); render();
    });
  });
  var u = document.getElementById('matchUpdated');
  if (u && data.updated) u.textContent = 'Last updated ' + data.updated + '. Official results are from the 1-SPORTS League.';
  render();
})();
