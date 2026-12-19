// ai.hocde.vn — menu động, kiểm tra Web Serial, video YouTube tải khi bấm.
(function () {
  var body = document.body;
  var burger = document.querySelector('.burger');
  if (burger) burger.addEventListener('click', function () {
    var open = body.classList.toggle('nav-open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  // Menu thả xuống: bấm để mở/đóng (điện thoại, bàn phím); di chuột vẫn mở trên máy tính.
  document.querySelectorAll('.dd-btn').forEach(function (btn) {
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var dd = btn.parentElement;
      var open = !dd.classList.contains('open');
      document.querySelectorAll('.dd.open').forEach(function (o) { if (o !== dd) { o.classList.remove('open'); o.querySelector('.dd-btn').setAttribute('aria-expanded', 'false'); } });
      dd.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
  document.addEventListener('click', function (ev) {
    if (!ev.target.closest('.dd')) document.querySelectorAll('.dd.open').forEach(function (o) { o.classList.remove('open'); });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { document.querySelectorAll('.dd.open').forEach(function (o) { o.classList.remove('open'); }); body.classList.remove('nav-open'); }
  });
  document.querySelectorAll('.menu a').forEach(function (a) { a.addEventListener('click', function () { body.classList.remove('nav-open'); }); });

  // Trình duyệt có nạp được không
  document.querySelectorAll('#serial-status, .serial-status').forEach(function (el) {
    if ('serial' in navigator) { el.textContent = '✅ Trình duyệt của bạn nạp firmware online được.'; el.style.color = 'var(--ok)'; }
    else { el.textContent = '⚠️ Trình duyệt này chưa hỗ trợ Web Serial — hãy mở bằng Chrome hoặc Edge trên máy tính, hoặc tải file để nạp bằng công cụ.'; el.style.color = 'var(--warn)'; }
  });

  // YouTube: chỉ tải iframe khi bấm
  document.querySelectorAll('.video').forEach(function (v) {
    var id = (v.dataset.yt || '').trim();
    if (!/^[\w-]{11}$/.test(id)) { v.classList.add('empty'); v.textContent = 'Video sắp có'; return; }
    v.innerHTML = '<img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg"><div class="play"><span></span></div>';
    v.addEventListener('click', function () {
      v.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="Video hướng dẫn"></iframe>';
    }, { once: true });
  });
})();
