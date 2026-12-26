T="$(cd "$(dirname "$0")/.." && pwd)"; export PYTHONPATH="$T:$PYTHONPATH"
bash $T/lab/sweep.sh h0 '{"much":0}'
bash $T/lab/sweep.sh art1 '{"artic":1}'
bash $T/lab/sweep.sh art3 '{"artic":0.3}'
BOOST=.35 bash $T/lab/sweep.sh bo3
BOOST=.7 bash $T/lab/sweep.sh bo7
BOOST=-.35 bash $T/lab/sweep.sh bom
bash $T/lab/sweep.sh br '{"c":{"breath":0.15}}'
bash $T/lab/sweep.sh te '{"c":{"tension":0.55,"breath":0.2}}'
bash $T/lab/sweep.sh dr '{"c":{"drift":0,"scoop":0,"vib":0}}'
bash $T/lab/sweep.sh bri '{"c":{"bright":0.65}}'
