'use strict';

document.documentElement.classList.add('fallback-display');
if (document.fonts) {
  document.fonts.ready.then(() => {
    const syneLoaded = Array.from(document.fonts).some((face) => (
      face.family.replace(/["']/g, '') === 'Syne' && face.status === 'loaded'
    ));
    document.documentElement.classList.toggle('fallback-display', !syneLoaded);
  });
}

const menu = document.querySelector('[data-menu-root]');
const menuToggle = menu?.querySelector('[data-menu-toggle]');

if (menuToggle) {
  const setMenu = (open) => {
    menu.classList.toggle('menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  };

  menuToggle.addEventListener('click', () => {
    setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
  });
  menu.querySelectorAll('.nav-links a').forEach((link) => {
    link.addEventListener('click', () => setMenu(false));
  });
  document.addEventListener('click', (event) => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
    setMenu(false);
    menuToggle.focus();
  });
  matchMedia('(min-width: 701px)').addEventListener('change', ({ matches }) => {
    if (matches) setMenu(false);
  });
}

const copyButton = document.querySelector('[data-copy-email]');

if (copyButton) {
  const label = copyButton.querySelector('[data-copy-label]');
  const status = document.querySelector('[data-copy-status]');
  let resetTimer;

  copyButton.addEventListener('click', async () => {
    const email = copyButton.dataset.copyEmail;
    let copied = false;

    try {
      await navigator.clipboard.writeText(email);
      copied = true;
    } catch {
      const field = document.createElement('textarea');
      field.value = email;
      field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
      field.readOnly = true;
      document.body.append(field);
      field.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        field.remove();
        copyButton.focus();
      }
    }

    clearTimeout(resetTimer);
    label.textContent = copied ? 'Copied!' : 'Copy Email';
    status.textContent = copied ? 'Email address copied.' : 'Copy failed. The email address is ' + email + '.';
    resetTimer = setTimeout(() => {
      label.textContent = 'Copy Email';
      status.textContent = '';
    }, 2300);
  });
}

document.querySelectorAll('[data-tabs]').forEach((widget) => {
  const bar = widget.querySelector('[role="tablist"]');
  const tabs = Array.from(bar.querySelectorAll('[role="tab"]'));
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

  function chooseTab(index, focus = false) {
    const active = tabs[index];
    tabs.forEach((tab, tabIndex) => {
      const selected = tabIndex === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[tabIndex].hidden = !selected;
    });

    if (focus) active.focus({ preventScroll: true });
    const bounds = active.getBoundingClientRect();
    const barBounds = bar.getBoundingClientRect();
    if (bounds.left < barBounds.left) bar.scrollLeft += bounds.left - barBounds.left - 6;
    if (bounds.right > barBounds.right) bar.scrollLeft += bounds.right - barBounds.right + 6;
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => chooseTab(index));
    tab.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      const destination = {
        ArrowLeft: index === 0 ? last : index - 1,
        ArrowRight: index === last ? 0 : index + 1,
        Home: 0,
        End: last
      }[event.key];

      if (destination === undefined) return;
      event.preventDefault();
      chooseTab(destination, true);
    });
  });
});
