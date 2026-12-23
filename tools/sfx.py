"""All sound effects, made from noise and sine waves. Run: Blender's python (has numpy)."""
import numpy as np, wave, sys, os, subprocess
R = 44100; out = sys.argv[-1]; g = np.random.default_rng(7)
def t(d): return np.arange(int(R*d))/R
def band(x, lo, hi, s=1.5):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1/R)+1e-9; return np.fft.irfft(X/(np.sqrt(1+(lo/f)**(4*s))*np.sqrt(1+(f/hi)**(4*s))), len(x))
def env(T, a, d): return np.minimum(T/a, 1)*np.exp(-np.maximum(T-a, 0)/d)
def sweep(T, a, b, k): return np.sin(2*np.pi*np.cumsum(b+(a-b)*np.exp(-T/k))/R)
def save(n, x, pk=.89):
    x = x/np.abs(x).max()*pk; f = min(200, len(x)//10)
    if not n.endswith('loop'): x[-f*4:] *= np.linspace(1, 0, f*4)
    p = f'{out}/{n}.wav'; w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
def N(T): return g.standard_normal(len(T))
for i in range(3):
    T = t(.32); q = 1+i*.09
    save(f'hit{i}', np.tanh(2.2*(1.1*sweep(T, 190*q, 62*q, .022)*env(T, .001, .07)+.9*band(N(T), 500*q, 3200)*env(T, .0008, .016)+.55*band(N(T), 120, 700)*env(T, .002, .05))))
    T = t(.6); save(f'heavy{i}', np.tanh(3*(1.4*sweep(T, 170*q, 41*q, .035)*env(T, .001, .14)+.9*band(N(T), 900*q, 5200)*env(T, .0006, .013)+.8*band(N(T), 90, 600)*env(T, .002, .09)+.35*band(N(T), 1500, 6000)*env(np.maximum(T-.018, 0), .001, .02)*(T > .018))))
    T = t(.34); c = .13; e = np.exp(-((T-c)/.055)**2); x = N(T); save(f'whoosh{i}', (band(x, 350*q, 1100*q)*e+.5*band(x, 1100*q, 3000)*np.exp(-((T-c-.02)/.035)**2)), .7)
    T = t(.42); f0 = (118-i*9)*np.exp(-T*1.1); ph = np.cumsum(f0)/R; src = 2*(ph % 1)-1+.35*N(T)
    save(f'grunt{i}', (band(src, 420, 760, 2)+.6*band(src, 950, 1350, 2)+.25*band(src, 2200, 2900, 2))*env(T, .018, .10), .75)
for i in range(2):
    T = t(.26); save(f'block{i}', np.tanh(1.6*(sweep(T, 240+30*i, 105, .02)*env(T, .001, .045)+.7*band(N(T), 250, 1300)*env(T, .001, .03))))
T = t(1.4); fall = np.zeros(len(T))
for d, a, f in ((0, 1, 48), (.11, .7, 62), (.27, .45, 80), (.42, .25, 95)): u = np.maximum(T-d, 0); m = T >= d; fall += a*m*(sweep(u, f*3, f, .03)*env(u, .002, .16)+.6*band(N(T), 80, 900)*env(u, .002, .08))
save('fall', np.tanh(2*fall))
T = t(3.2); bell = sum(a*np.sin(2*np.pi*f*T)*np.exp(-T/d) for f, a, d in ((612, 1, 1.5), (1224*1.003, .6, 1.0), (1530, .5, .7), (2010, .45, .5), (2890, .3, .3), (4100, .2, .14))); save('bell', bell*np.minimum(T/.001, 1)+.3*band(N(T), 2000, 7000)*env(T, .001, .012))
T = t(.9); hb = sum(a*(T >= d)*sweep(np.maximum(T-d, 0), 75, 42, .04)*env(np.maximum(T-d, 0), .008, .07) for d, a in ((0, 1), (.24, .7))); save('heart', hb)
def crowd(D, excite, seed):                      # many separate voices, each with its own pitch and vowel
    r = np.random.default_rng(seed); T = t(D); L = len(T); x = np.zeros(L)
    for _ in range(46):
        d = r.uniform(.25, .9)*(1.5 if excite else 1); u = t(d); f = r.uniform(110, 230)*(1.5 if excite else 1); ph = np.cumsum(f*(1+.10*np.sin(2*np.pi*r.uniform(.8, 3)*u+r.uniform(0, 6))+(.12 if excite else -.1)*u/d))/R
        s = 2*(ph % 1)-1+.5*r.standard_normal(len(u)); F = r.choice([(500, 900), (650, 1150), (350, 1900), (450, 800)]); v = band(s, F[0]*.85, F[0]*1.2, 2)+.7*band(s, F[1]*.9, F[1]*1.15, 2)
        v *= np.sin(np.pi*u/d)**.7*r.uniform(.3, 1); i = (r.integers(0, L)+np.arange(len(u))) % L; np.add.at(x, i, v)
    n = r.standard_normal(L); b = band(n, 350, 1400 if not excite else 2600); return x/np.abs(x).max()+(.22 if not excite else .4)*b/np.abs(b).max()
save('crowdloop', crowd(9, False, 1), .6)
for i in range(2):
    c = crowd(2.6, True, 5+i); T = np.arange(len(c))/R; save(f'cheer{i}', c*np.minimum(T/.12, 1)*np.exp(-np.maximum(T-.6, 0)/.75), .8)
T = t(6); hum = np.zeros(len(T))
for f, a in ((50, .6), (100, 1), (150, .25), (200, .35), (300, .12)): hum += a*np.sin(2*np.pi*f*T)
save('humloop', hum*.35+3*band(N(T), 40, 220)/3, .5)
for f in sorted(os.listdir(out)):
    if f.endswith('.wav'): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{out}/{f}', '-c:a', 'aac', '-b:a', '112k', f'{out}/{f[:-4]}.m4a'], check=True); os.remove(f'{out}/{f}')
