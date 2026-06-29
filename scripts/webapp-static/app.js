(function () {
  const data = JSON.parse(document.getElementById('docs-data').textContent);
  const docsBySlug = new Map(data.docs.map((doc) => [doc.slug, doc]));

  const navEl = document.getElementById('nav');
  const articleEl = document.getElementById('article');
  const contentEl = document.getElementById('content');
  const sidebarEl = document.getElementById('sidebar');
  const backdropEl = document.querySelector('.backdrop');
  const menuToggle = document.querySelector('.menu-toggle');

  function routeFromHash() {
    const hash = window.location.hash.replace(/^#\/?/, '');
    if (hash && docsBySlug.has(hash)) {
      return hash;
    }
    return data.defaultSlug;
  }

  function setHash(slug) {
    const next = `#/${slug}`;
    if (window.location.hash !== next) {
      window.location.hash = next;
    }
  }

  function closeSidebar() {
    document.body.classList.remove('nav-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    backdropEl.hidden = true;
  }

  function openSidebar() {
    document.body.classList.add('nav-open');
    menuToggle.setAttribute('aria-expanded', 'true');
    backdropEl.hidden = false;
  }

  function renderNavNode(node, depth = 0) {
    const fragment = document.createDocumentFragment();

    if (node.name) {
      const heading = document.createElement('div');
      heading.className = 'nav-section';
      heading.style.setProperty('--depth', depth);
      heading.textContent = node.name;
      fragment.appendChild(heading);
    }

    for (const doc of node.docs) {
      const link = document.createElement('a');
      link.href = `#/${doc.slug}`;
      link.className = 'nav-link';
      link.dataset.slug = doc.slug;
      link.textContent = doc.title;
      link.style.setProperty('--depth', depth + 1);
      fragment.appendChild(link);
    }

    for (const child of node.children) {
      fragment.appendChild(renderNavNode(child, depth + 1));
    }

    return fragment;
  }

  function updateActiveNav(slug) {
    navEl.querySelectorAll('.nav-link').forEach((link) => {
      link.classList.toggle('active', link.dataset.slug === slug);
    });
  }

  function showDoc(slug) {
    const doc = docsBySlug.get(slug);
    if (!doc) {
      articleEl.innerHTML = '<p class="empty-state">No documents found. Add markdown files to <code>docs/</code> and rebuild.</p>';
      document.title = 'Human to Human — Docs';
      return;
    }

    articleEl.innerHTML = doc.html;
    document.title = `${doc.title} — Human to Human`;
    updateActiveNav(slug);
    contentEl.scrollTop = 0;
    contentEl.focus({ preventScroll: true });
  }

  function navigate(slug) {
    if (!docsBySlug.has(slug)) {
      return;
    }
    setHash(slug);
    showDoc(slug);
    closeSidebar();
  }

  navEl.appendChild(renderNavNode(data.nav));

  navEl.addEventListener('click', (event) => {
    const link = event.target.closest('.nav-link');
    if (!link) {
      return;
    }
    event.preventDefault();
    navigate(link.dataset.slug);
  });

  menuToggle.addEventListener('click', () => {
    if (document.body.classList.contains('nav-open')) {
      closeSidebar();
    } else {
      openSidebar();
    }
  });

  backdropEl.addEventListener('click', closeSidebar);

  window.addEventListener('hashchange', () => {
    showDoc(routeFromHash());
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 900) {
      closeSidebar();
    }
  });

  showDoc(routeFromHash());
})();
