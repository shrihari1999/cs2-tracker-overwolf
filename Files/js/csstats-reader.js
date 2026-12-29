// Runs on csstats.gg inside CsStatsWindow (see content_scripts in manifest.json).
// Waits for the page to load its stats, then sends the match IDs to MainWindow.
(function () {
  if (window.csStatsReaderStarted) return;
  window.csStatsReaderStarted = true;

  // Parses the object literal that follows idx in a script's text
  function extractJSObject(scriptText, idx) {
    const start = scriptText.indexOf('{', idx);
    let depth = 0;
    for (let i = start; i < scriptText.length; i++) {
      if (scriptText[i] === '{') depth++;
      else if (scriptText[i] === '}') depth--;
      if (depth === 0) return JSON.parse(scriptText.substring(start, i + 1));
    }
    return null;
  }

  function send(id, content) {
    if (typeof overwolf === 'undefined' || !overwolf.windows?.sendMessage) {
      console.error('csstats reader: overwolf.windows.sendMessage is not available on this page');
      return;
    }
    overwolf.windows.sendMessage('MainWindow', id, content, (result) => {
      if (result && result.success === false) console.error('csstats reader: send failed', result.error);
    });
  }

  function readMatchIds() {
    for (const script of document.scripts) {
      const idx = script.textContent.indexOf('var stats =');
      if (idx !== -1) return extractJSObject(script.textContent, idx)?.matches ?? null;
    }
    return null;
  }

  console.log('csstats reader: started on', location.pathname);
  send('csstats-alive', {}); // straight away, as a check can replace the page within a second

  const timer = setInterval(() => {
    const playerId = location.pathname.match(/^\/player\/(\d+)/)?.[1];
    const matchIds = playerId ? readMatchIds() : null;
    if (matchIds) {
      clearInterval(timer);
      send('csstats-matches', { playerId, matchIds });
    } else if (!document.title.startsWith('Just a moment')) {
      send('csstats-alive', {});
    }
  }, 1000);
})();
