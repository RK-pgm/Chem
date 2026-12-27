(() => {
  const hero = document.querySelector('.hero');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!hero || motion.matches) return;
  let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0;
  function move() {
    x += (targetX - x) * .09;
    y += (targetY - y) * .09;
    hero.style.setProperty('--shift-x', x.toFixed(2) + 'px');
    hero.style.setProperty('--shift-y', y.toFixed(2) + 'px');
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > .08) frame = requestAnimationFrame(move);
    else frame = 0;
  }
  function animate() { if (!frame) frame = requestAnimationFrame(move); }
  hero.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const rect = hero.getBoundingClientRect();
    targetX = ((event.clientX - rect.left) / rect.width - .5) * 14;
    targetY = ((event.clientY - rect.top) / rect.height - .5) * 10;
    animate();
  });
  hero.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; animate(); });
})();
