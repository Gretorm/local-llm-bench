const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const dir = '<game folder>';

const server = http.createServer((req, res) => {
  let url = req.url;
  if (url === '/') url = '/index.html';
  const filePath = path.join(dir, url.substr(1));
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(content);
    }
  });
});

server.listen(8080, () => {
  console.log('Server running at http://localhost:8080');
  exec('start chrome http://localhost:8080', (err) => {
    if (err) console.log('Browser exec error:', err);
  });
});