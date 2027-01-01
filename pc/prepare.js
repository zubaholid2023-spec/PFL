// Umumiy sahifalarni Android loyihasidan olib, kompyuter uchun .ts pleyerini qo'shadi
const fs = require('fs'), path = require('path');
const src = process.env.WWW || path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'node_modules', 'mpegts.js', 'dist', 'mpegts.js'), path.join(out, 'mpegts.js'));
fs.copyFileSync(path.join(__dirname, 'icon.png'), path.join(out, 'icon.png'));
const page = path.join(out, 'index.html'), html = fs.readFileSync(page, 'utf8'), tag = '<script src="app.js"></script>';
if (!html.includes(tag)) throw new Error('index.html kutilgandek emas');
fs.writeFileSync(page, html.replace(tag, '<script src="mpegts.js"></script>' + tag));
