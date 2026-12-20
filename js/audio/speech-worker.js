import {renderSpeech} from './speech-render.js';
self.onmessage=({data:{id,text,tone}})=>{
  try {
    const result=renderSpeech(text,tone);
    self.postMessage({id,result},[result.samples.buffer]);
  } catch(e) { self.postMessage({id,error:e.message}); }
};
