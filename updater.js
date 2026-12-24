// "Update from GitHub": fetches the app's own files from your repository.
// Whoever can change that repository can change what runs on this PC, so only point it at one you trust.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WANTED = /^[\w -]+(\.[\w-]+)*\.(js|html|css|json|cs|bat|ico|png|md)$/i;
const NEEDED = ['main.js', 'player.html', 'package.json'];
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
    let tree = (await api(repo, `git/trees/${sha}`)).tree, prefix = '';
    // the files may have been uploaded inside a folder
    if (!tree.some(f => f.path === 'main.js')) {
      for (const folder of tree.filter(f => f.type === 'tree')) {
        const inside = (await api(repo, `git/trees/${folder.sha}`)).tree;
        if (inside.some(f => f.path === 'main.js')) { tree = inside; prefix = `${folder.path}/`; break; }
      }
    }
    const names = tree.filter(f => f.type === 'blob' && WANTED.test(f.path) && f.path !== 'package-lock.json').map(f => f.path);
    if (NEEDED.some(n => !names.includes(n))) throw new Error('That repository doesn’t hold the player’s files.');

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
      if (fs.existsSync(here)) fs.copyFileSync(here, path.join(backup, name)); else added.push(name);
    }
    try {
      for (const [name, data] of files) fs.writeFileSync(path.join(appDir, name), data);
    } catch (e) {
      for (const name of fs.readdirSync(backup)) fs.copyFileSync(path.join(backup, name), path.join(appDir, name));
      for (const name of added) fs.rmSync(path.join(appDir, name), { force: true });
      throw new Error('Couldn’t write the new files, so the old ones were put back.');
    }
    fs.writeFileSync(stateFile, JSON.stringify({ sha }));
    return { count: files.size, reinstall };
  }

  const safe = fn => async (...args) => { try { return await fn(...args); } catch (e) { return { error: e.message }; } };
  return { check: safe(check), apply: safe(apply), defaultRepo };
};
