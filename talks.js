/* Talks carousel. Each thumbnail is a normal link to its video page. With JavaScript on,
   clicking it plays the video in place. Nothing loads from the video sites before a click. */
(function () {
  var root = document.querySelector('#talks');
  if (!root) return;
  var track = root.querySelector('.talks-track');

  var talks = Array.prototype.slice.call(track.querySelectorAll('.talk'));
  var prev = root.querySelector('.talks-prev');
  var next = root.querySelector('.talks-next');
  var count = root.querySelector('.talks-count');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  root.querySelector('.talks-controls').hidden = false;

  function stop() {
    var frame = track.querySelector('iframe');
    if (!frame) return;
    var link = frame.parentNode.querySelector('.talk-play');
    frame.remove();
    link.hidden = false;
  }

  function offset(i) { return talks[i].offsetLeft - talks[0].offsetLeft; }
  function atEnd() { return track.scrollLeft >= track.scrollWidth - track.clientWidth - 4; }

  function current() {
    if (atEnd()) return talks.length - 1;
    var best = 0;
    talks.forEach(function (t, i) {
      if (Math.abs(offset(i) - track.scrollLeft) < Math.abs(offset(best) - track.scrollLeft)) best = i;
    });
    return best;
  }

  function update() {
    var i = current();
    prev.disabled = track.scrollLeft < 4;
    next.disabled = atEnd();
    count.textContent = (i + 1) + ' of ' + talks.length;
  }

  function go(step) {
    stop();
    var i = Math.max(0, Math.min(talks.length - 1, current() + step));
    track.scrollTo({ left: offset(i), behavior: still.matches ? 'auto' : 'smooth' });
  }

  prev.addEventListener('click', function () { go(-1); });
  next.addEventListener('click', function () { go(1); });
  track.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);

  track.addEventListener('click', function (e) {
    var link = e.target.closest('.talk-play[data-embed]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    stop();
    var frame = document.createElement('iframe');
    frame.src = link.dataset.embed;
    frame.title = link.closest('.talk').querySelector('h3').textContent;
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    link.hidden = true;
    link.parentNode.appendChild(frame);
    frame.focus();
  });

  update();
})();
