"""how much of the words survives: Whisper on the recording is the reference, then the same place through the models"""
from rate import *; os.chdir('/home/claude/g'); from evalac import *; from evalid import mixp
def heard(y,sr=48000): 
    d=os.getcwd(); os.chdir('/home/claude/work/vox'); r=transcribe(y,sr); os.chdir(d); return r
