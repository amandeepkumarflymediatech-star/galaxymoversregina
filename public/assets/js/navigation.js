document.addEventListener('DOMContentLoaded', () => {
    const nav = document.querySelector('[data-nav]');

    if (!nav) {
        return;
    }

    const menu = nav.querySelector('[data-menu]');
    const menuToggle = nav.querySelector('[data-menu-toggle]');
    const submenuToggles = nav.querySelectorAll('[data-submenu-toggle]');
    const mobileBreakpoint = window.matchMedia('(max-width: 920px)');

    const closeSubmenus = () => {
        submenuToggles.forEach((toggle) => {
            const submenu = document.getElementById(toggle.getAttribute('aria-controls'));

            toggle.setAttribute('aria-expanded', 'false');
            submenu?.classList.remove('is-open');
        });
    };

    const closeMenu = () => {
        menu?.classList.remove('is-open');
        menuToggle?.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('nav-open');
        closeSubmenus();
    };

    menuToggle?.addEventListener('click', () => {
        const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';

        menuToggle.setAttribute('aria-expanded', String(!isOpen));
        menu?.classList.toggle('is-open', !isOpen);
        document.body.classList.toggle('nav-open', !isOpen);

        if (isOpen) {
            closeSubmenus();
        }
    });

    submenuToggles.forEach((toggle) => {
        toggle.addEventListener('click', () => {
            const submenu = document.getElementById(toggle.getAttribute('aria-controls'));
            const isOpen = toggle.getAttribute('aria-expanded') === 'true';

            submenuToggles.forEach((otherToggle) => {
                const otherSubmenu = document.getElementById(otherToggle.getAttribute('aria-controls'));

                if (otherToggle !== toggle) {
                    otherToggle.setAttribute('aria-expanded', 'false');
                    otherSubmenu?.classList.remove('is-open');
                }
            });

            toggle.setAttribute('aria-expanded', String(!isOpen));
            submenu?.classList.toggle('is-open', !isOpen);
        });
    });

    document.addEventListener('click', (event) => {
        if (mobileBreakpoint.matches && !nav.contains(event.target)) {
            closeMenu();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeMenu();
        }
    });

    window.addEventListener('resize', () => {
        if (!mobileBreakpoint.matches) {
            closeMenu();
        }
    });
});