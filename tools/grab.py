import subprocess,base64,sys,os
t=subprocess.run(['pbpaste'],capture_output=True).stdout.decode()
if not t.startswith('CDIMG:'):print('no image on clipboard');sys.exit(1)
_,tag,u=t.split(':',2);b=base64.b64decode(u.split(',',1)[1])
p=f'/private/tmp/claude-501/s/503585373702/scratchpad/sheets/{tag}.png';open(p,'wb').write(b);print(p,len(b))
subprocess.run(['pbcopy'],input=b'')
