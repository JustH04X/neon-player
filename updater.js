// "Update from GitHub": fetches the app's own files from your repository.
// Whoever can change that repository can change what runs on this PC, so only point it at one you trust.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// The app's own files: those at the top, and anything in its app and setup folders (never dot files or "..")
const NAME = /^[\w -]+(\.[\w-]+)*\.(js|html|css|json|cs|bat|ico|png|md)$/i;
const wanted = file => {
  const parts = file.split('/'), name = parts.pop();
  return NAME.test(name) && name !== 'package-lock.json' && (!parts.length || (['app', 'setup'].includes(parts[0]) && parts.every(p => /^[\w -]+$/.test(p))));
};
const tidyRepo = text => {
  const m = String(text || '').trim().replace(/\.git$/, '').replace(/\/+$/, '').match(/^(?:https?:\/\/github\.com\/)?([\w.-]+\/[\w.-]+)$/i);
  return m ? m[1] : '';
};

module.exports = ({ appDir, dataDir, get = fetch }) => {
  const stateFile = path.join(dataDir, 'update.json');
  const installed = () => { try { return JSON.parse(fs.readFileSync(stateFile, 'utf8')).sha; } catch (e) { return ''; } };
  const read = async url => {
    const r = await get(url, { headers: { 'User-Agent': 'NeonPlayer', Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (r.status === 404) throw new Error('GitHub can’t find that repository. It needs to be public.');
    if (r.status === 403 || r.status === 429) throw new Error('GitHub is asking to slow down. Try again in an hour.');
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    return r;
  };
  const api = async (repo, rest) => (await read(`https://api.github.com/repos/${repo}/${rest}`)).json();
  const defaultRepo = () => { try { return tidyRepo(require(path.join(appDir, 'package.json')).updateRepo); } catch (e) { return ''; } };

  async function check(text) {
    const repo = tidyRepo(text) || defaultRepo();
    if (!repo) return { error: 'Type your GitHub page first, like yourname/neon-player.' };
    const [latest] = await api(repo, 'commits?per_page=1');
    return { repo, sha: latest.sha, current: latest.sha === installed(),
      note: latest.commit.message.split('\n')[0].slice(0, 80), date: latest.commit.committer.date };
  }

  async function apply(text, sha) {
    const repo = tidyRepo(text) || defaultRepo();
    if (!repo || !/^[0-9a-f]{40}$/.test(sha)) throw new Error('Check for an update first.');
    const tree = (await api(repo, `git/trees/${sha}?recursive=1`)).tree.filter(f => f.type === 'blob').map(f => f.path);
    // the files may have been uploaded inside a folder
    const prefix = tree.includes('package.json') ? '' : (tree.find(f => /^[^/]+\/package\.json$/.test(f)) || '').replace('package.json', '');
    const names = tree.filter(f => f.startsWith(prefix)).map(f => f.slice(prefix.length)).filter(wanted);
    const flat = ['main.js', 'player.html'], foldered = ['app/main.js', 'app/screens/player.html'];
    if (!names.includes('package.json') || ![flat, foldered].some(set => set.every(n => names.includes(n))))
      throw new Error('That repository doesn’t hold the player’s files.');

    // download and check everything before touching anything
    const files = new Map();
    for (const name of names) {
      const url = `https://raw.githubusercontent.com/${repo}/${sha}/${(prefix + name).split('/').map(encodeURIComponent).join('/')}`;
      const data = Buffer.from(await (await read(url)).arrayBuffer());
      try {
        if (name.endsWith('.js')) new vm.Script(data.toString('utf8'), { filename: name });
        if (name === 'package.json') JSON.parse(data.toString('utf8'));
      } catch (e) { throw new Error(`${name} in the update is broken, so nothing was changed.`); }
      files.set(name, data);
    }
    const needs = json => { const p = JSON.parse(json); return JSON.stringify([p.dependencies, p.devDependencies]); };
    const reinstall = needs(files.get('package.json').toString('utf8')) !== needs(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));

    const backup = path.join(dataDir, 'backup');
    fs.rmSync(backup, { recursive: true, force: true }); fs.mkdirSync(backup, { recursive: true });
    const added = [];
    for (const name of files.keys()) {
      const here = path.join(appDir, name);
      const copy = path.join(backup, name);
      if (fs.existsSync(here)) { fs.mkdirSync(path.dirname(copy), { recursive: true }); fs.copyFileSync(here, copy); } else added.push(name);
    }
    try {
      for (const [name, data] of files) {
        fs.mkdirSync(path.dirname(path.join(appDir, name)), { recursive: true });
        fs.writeFileSync(path.join(appDir, name), data);
      }
    } catch (e) {
      for (const name of files.keys()) if (!added.includes(name)) fs.copyFileSync(path.join(backup, name), path.join(appDir, name));
      for (const name of added) fs.rmSync(path.join(appDir, name), { force: true });
      throw new Error('Couldn’t write the new files, so the old ones were put back.');
    }
    fs.writeFileSync(stateFile, JSON.stringify({ sha }));
    return { count: files.size, reinstall };
  }

  const safe = fn => async (...args) => { try { return await fn(...args); } catch (e) { return { error: e.message }; } };
  return { check: safe(check), apply: safe(apply), defaultRepo };
};
