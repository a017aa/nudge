(() => {
  try {
    const savedTheme = localStorage.getItem('nudge_theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (savedTheme === 'dark' || (!savedTheme && prefersDark)) {
      document.documentElement.classList.add('dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#171513');
    }
    const savedLanguage = localStorage.getItem('nudge_lang');
    if (['en', 'az', 'tr'].includes(savedLanguage)) {
      document.documentElement.lang = savedLanguage;
    }
  } catch {
    // Local storage may be unavailable in privacy mode.
  }
})();
