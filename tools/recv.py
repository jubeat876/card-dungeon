import http.server, os, re
OUT='/private/tmp/claude-501/s/503585373702/scratchpad/sheets'
class H(http.server.BaseHTTPRequestHandler):
    def cors(self):
        self.send_header('Access-Control-Allow-Origin','https://chatgpt.com')
        self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers','*')
        self.send_header('Access-Control-Allow-Private-Network','true')
    def do_OPTIONS(self):
        self.send_response(204);self.cors();self.end_headers()
    def do_POST(self):
        name=re.sub(r'[^\w.-]','',self.path.strip('/'))[:60] or 'x.png'
        n=int(self.headers.get('Content-Length',0));data=self.rfile.read(n)
        open(os.path.join(OUT,name),'wb').write(data)
        self.send_response(200);self.cors();self.end_headers();self.wfile.write(b'ok %d'%n)
    def log_message(self,*a):pass
http.server.HTTPServer(('127.0.0.1',8765),H).serve_forever()
