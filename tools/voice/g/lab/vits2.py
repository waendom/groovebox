import sys,os; sys.path[:0]=['/home/claude/g','/home/claude/singer-g/tools/voice','/home/claude/singer-g/tools/voice/g2p']
from vits import *
import tts
T=['Please call Stella and ask her to bring these things with her from the store.','The rainbow is a division of white light into many beautiful colors.','There is a pot of gold at the end of it.','People look but no one ever finds it when a man looks for something beyond his reach.']
P=sorted(glob.glob(R+'*')); E={p.split('/')[-1]:np.mean([spk(flac(f),48000) for f in sorted(glob.glob(p+'/*.flac'))[-3:]],0) for p in P}
def words(t):
    o=subprocess.run(['node','--input-type=module','-e',"import {sayText} from '/home/claude/singer-g/js/vox/g2p.js'; const {words}=sayText(process.argv[1]); console.log(JSON.stringify(words.map(w=>w.phones)))",t],capture_output=True,text=True).stdout; return json.loads(o)
print(words(T[2])); np.save('/home/claude/g/spk.npy',E,allow_pickle=True)
