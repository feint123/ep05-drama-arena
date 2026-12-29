import { getSeriesById } from '../data/episodes.d4a69171.js';
import { svgIcon } from './SvgIcons.023c6175.js';
import { formatKineticText } from './EndingProgressStore.cde2c512.js';

export function createSkitTheaterController({
  audio,
  getEngine,
  getHeroDna,
  getHeroPortraitUrl,
}) {
  const dramaTheater = document.getElementById('dramaTheater');
  const theaterEpTag = document.getElementById('theaterEpTag');
  const theaterProgress = document.getElementById('theaterProgress');
  const theaterSkipBtn = document.getElementById('theaterSkipBtn');
  const theaterLeft = document.getElementById('theaterLeft');
  const theaterLeftImg = document.getElementById('theaterLeftImg');
  const theaterLeftName = document.getElementById('theaterLeftName');
  const theaterRight = document.getElementById('theaterRight');
  const theaterRightImg = document.getElementById('theaterRightImg');
  const theaterRightName = document.getElementById('theaterRightName');
  const theaterStamp = document.getElementById('theaterStamp');
  const theaterSpeaker = document.getElementById('theaterSpeaker');
  const theaterVoicePill = document.getElementById('theaterVoicePill');
  const theaterText = document.getElementById('theaterText');
  const theaterNextHint = document.getElementById('theaterNextHint');

  theaterSkipBtn.innerHTML = `跳过演出 ${svgIcon('skip')}`;
  theaterVoicePill.innerHTML = `${svgIcon('camera3d')} 3D 实景片场运镜 · ${svgIcon('voice')} 语音演出`;
  theaterNextHint.innerHTML = `点击屏幕任意位置 / 空格切换镜头 ${svgIcon('play')}`;

  let theaterState = null;

  function stopTheater(invokeDone = false) {
    const engine = getEngine?.();
    if (!theaterState) {
      engine?.director?.skip?.();
      return;
    }
    const doneCb = theaterState.onDone;
    clearInterval(theaterState.typeTimer);
    theaterState = null;
    audio.stopVoice();
    engine?.director?.skip?.();
    dramaTheater.classList.add('hidden');
    dramaTheater.classList.remove('is-shake', 'is-flash');
    if (invokeDone) doneCb?.();
  }

  function renderTheaterBeat(idx) {
    if (!theaterState) return;
    const beat = theaterState.beats[idx];
    if (!beat) {
      stopTheater(true);
      return;
    }

    const engine = getEngine?.();
    if (idx > 0) {
      engine?.director?.goToLine?.(idx);
    }

    theaterState.idx = idx;
    theaterState.fullText = beat.text || '';
    theaterState.charPos = 0;
    theaterState.typing = true;

    theaterProgress.innerHTML = theaterState.beats
      .map((_, i) => `<span class="theater-dot ${i < idx ? 'is-done' : i === idx ? 'is-cur' : ''}"></span>`)
      .join('');

    const isLeft = beat.side === 'left';
    const heroDna = getHeroDna?.();
    const heroPortraitUrl = getHeroPortraitUrl?.();
    theaterLeft.classList.toggle('is-active', isLeft);
    theaterRight.classList.toggle('is-active', !isLeft);
    theaterLeftImg.src = heroPortraitUrl;
    theaterLeftName.textContent = isLeft ? beat.speaker : (heroDna?.codename || '主角');
    const enemySpriteKey = beat.sprite || theaterState.series.previewSprite || 'boss_young_master';
    theaterRightImg.src = engine.getSpriteUrl(enemySpriteKey);
    theaterRightName.textContent = !isLeft ? beat.speaker : theaterState.series.title.slice(0, 8);

    if (beat.stamp) {
      theaterStamp.textContent = beat.stamp;
      theaterStamp.classList.remove('hidden');
      theaterStamp.style.animation = 'none';
      void theaterStamp.offsetWidth;
      theaterStamp.style.animation = '';
      audio.playStampSlam();
    } else {
      theaterStamp.classList.add('hidden');
    }

    dramaTheater.classList.remove('is-shake', 'is-flash');
    void dramaTheater.offsetWidth;
    if (beat.fx === 'slap' || beat.fx === 'shake') {
      dramaTheater.classList.add('is-shake');
      if (beat.fx === 'slap') audio.playSlap(1);
    } else if (beat.fx === 'flash') {
      dramaTheater.classList.add('is-flash');
    }

    theaterSpeaker.textContent = beat.speaker || '旁白';
    theaterText.innerHTML = '';
    audio.speakLine(beat.text, beat.role || 'hero');

    clearInterval(theaterState.typeTimer);
    theaterState.typeTimer = setInterval(() => {
      if (!theaterState) return;
      theaterState.charPos += 2;
      if (theaterState.charPos >= theaterState.fullText.length) {
        theaterText.innerHTML = formatKineticText(theaterState.fullText);
        theaterState.typing = false;
        clearInterval(theaterState.typeTimer);
      } else {
        theaterText.textContent = theaterState.fullText.slice(0, theaterState.charPos);
      }
    }, 26);
  }

  function advanceTheater() {
    if (!theaterState) return;
    if (theaterState.typing) {
      clearInterval(theaterState.typeTimer);
      theaterText.innerHTML = formatKineticText(theaterState.fullText);
      theaterState.typing = false;
      return;
    }
    audio.playUiClick();
    renderTheaterBeat(theaterState.idx + 1);
  }

  function startSkitTheater(episode, onDone) {
    const series = getSeriesById(episode.seriesId);
    theaterEpTag.textContent = `${series.channel} · ${episode.num}《${episode.title}》`;
    theaterState = {
      episode,
      series,
      beats: episode.skitBeats || [],
      idx: 0,
      typing: false,
      fullText: '',
      charPos: 0,
      typeTimer: 0,
      onDone,
    };
    dramaTheater.classList.remove('hidden');
    renderTheaterBeat(0);
  }

  dramaTheater.addEventListener('click', (e) => {
    if (e.target.closest('#theaterSkipBtn')) return;
    advanceTheater();
  });
  theaterSkipBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.playUiClick();
    stopTheater(true);
  });
  window.addEventListener('keydown', (e) => {
    if (!theaterState) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      advanceTheater();
    } else if (e.code === 'Escape') {
      e.preventDefault();
      stopTheater(true);
    }
  });

  return {
    startSkitTheater,
    stopTheater,
    advanceTheater,
  };
}
