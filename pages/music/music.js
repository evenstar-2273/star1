const request = require('../../utils/request');
const app = getApp(); // 全局实例

Page({
  data: {
    searchKey: '',        // 搜索关键词
    musicList: [],        // 搜索结果
    searching: false,     // 搜索中
    searchingComplete: false, // 搜索完成
    dailySong: {},        // 随机听
    dailySongError: '',    // 随机听错误提示
    currentMusic: {},     // 当前播放音乐
    isPlaying: false,     // 播放状态
    currentTime: 0,       // 当前播放时间（秒）
    duration: 0,          // 总时长（秒）
    currentTimeText: '0:00',
    durationText: '0:00',
    lyricLines: [],       // 歌词数组
    currentLyricIndex: -1,// 当前歌词索引
    showLyric: false,     // 歌词弹窗显示状态
    lyricScrollTop: 0,    // 歌词滚动距离（px，用于 scroll-view）
    lyricContainerHeightPx: 300, // 歌词可视区高度 px，打开弹窗时测量
    windowHeight: 0,      // 屏幕高度（rpx）
    isAudioReady: false   // 音频是否加载完成
  },

  bgAudio: null,  // 音频上下文
  lyricItemHeight: 76,   // 歌词项高度 rpx（仅用于与 lyricItemHeightPx 一致）
  lyricItemHeightPx: 0, // 歌词项高度 px，onLoad 时按 76*(windowWidth/750) 计算

  onLoad() {
    // 初始化屏幕尺寸（歌词滚动用 px，需 rpx→px 换算）
    const systemInfo = wx.getSystemInfoSync();
    const windowWidth = systemInfo.windowWidth;
    this.setData({ windowHeight: systemInfo.windowHeight * 2 });
    this.lyricItemHeightPx = 76 * (windowWidth / 750);

    // 初始化音频上下文（全局单例）
    this.bgAudio = app.globalData.bgAudioManager;

    // 绑定音频事件
    this.bindAudioEvents();

    // 加载随机听
    this.getDailySong();
  },

  // 绑定音频事件
  bindAudioEvents() {
    // 音频加载完成事件（获取时长）
    this.bgAudio.onCanplay(() => {
      const duration = this.bgAudio.duration || 0;
      this.setData({
        isAudioReady: true,
        duration,
        durationText: this.formatSecToDisplay(duration)
      });
    });

    // 播放事件
    this.bgAudio.onPlay(() => {
      this.setData({ isPlaying: true });
      app.globalData.isPlaying = true;
    });

    // 暂停事件
    this.bgAudio.onPause(() => {
      this.setData({ isPlaying: false });
      app.globalData.isPlaying = false;
    });

    // 错误事件
    this.bgAudio.onError(() => {
      wx.showToast({ title: '播放失败，请换一首', icon: 'none' });
      this.setData({ isPlaying: false, isAudioReady: false });
      app.globalData.isPlaying = false;
    });

    // 进度更新事件（同步进度条与歌词）
    this.bgAudio.onTimeUpdate(() => {
      const currentTime = this.bgAudio.currentTime || 0;
      const duration = this.bgAudio.duration || this.data.duration || 0;
      this.setData({
        currentTime,
        duration,
        currentTimeText: this.formatSecToDisplay(currentTime),
        durationText: this.formatSecToDisplay(duration)
      });
      this.syncLyric();
    });

    // 音频结束事件（重置进度与歌词）
    this.bgAudio.onEnded(() => {
      this.setData({ currentLyricIndex: -1, lyricScrollTop: 0, currentTime: 0 });
    });
  },

  // 获取随机听
  getDailySong() {
    const url = 'https://api.zxki.cn/api/wyyrg?type=json';
    request.get(url)
      .then(res => {
        if (res.code === 1 && res.data && res.data.id) {
          const song = {
            id: res.data.id,
            name: res.data.name,
            singer: res.data.artistsname || '未知歌手',
            url: res.data.url,
            album: res.data.alname || '未知专辑',
            coverImgUrl: res.data.picurl || 'https://p2.music.126.net/6y-UleORITEDbvrOLV0Q8A==/5639395138885805.jpg',
            duration: '--:--'
          };
          this.setData({ dailySong: song, dailySongError: '' });
        } else {
          this.setData({ dailySongError: '随机听加载失败' });
          wx.showToast({ title: '随机听获取失败', icon: 'none' });
        }
      })
      .catch(err => {
        console.error('随机听接口报错：', err);
        this.setData({ dailySongError: '随机听加载失败' });
        wx.showToast({ title: '网络异常，请稍后重试', icon: 'none' });
      });
  },

  // 获取歌词（播放后自动弹出）（不变）
  getLyric(songId) {
    const url = `https://music.163.com/api/song/lyric?id=${songId}&lv=1&kv=1&tv=-1`;
    request.get(url)
      .then(res => {
        let lyricLines = [];
        if (res.code === 200 && res.lrc?.lyric) {
          lyricLines = this.parseLyric(res.lrc.lyric);
          this.setData({ showLyric: true });
        } else {
          this.setData({ showLyric: false });
          wx.showToast({ title: '暂无歌词', icon: 'none' });
        }
        this.setData({ lyricLines });
      })
      .catch(err => {
        console.error('获取歌词失败：', err);
        this.setData({ lyricLines: [], showLyric: false });
        wx.showToast({ title: '歌词加载失败', icon: 'none' });
      });
  },

  // 解析歌词（不变）
  parseLyric(lyricStr) {
    const lines = lyricStr.split('\n').filter(line => line.trim());
    const lyricReg = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;
    const result = [];

    lines.forEach(line => {
      const match = line.match(lyricReg);
      if (match) {
        const minute = parseInt(match[1]);
        const second = parseInt(match[2]);
        const millisecond = match[3].length === 3 ? parseInt(match[3]) : parseInt(match[3]) * 10;
        const time = minute * 60 * 1000 + second * 1000 + millisecond;
        const content = match[4].trim();
        if (content) result.push({ time, content });
      }
    });
    return result.sort((a, b) => a.time - b.time);
  },

  // 歌词滚动：当前行居中在可视区（scroll-top 单位 px）
  getLyricScrollTopPx(targetIndex) {
    const { lyricLines, lyricContainerHeightPx } = this.data;
    if (lyricLines.length === 0 || targetIndex < 0) return 0;
    const h = this.lyricItemHeightPx || 38;
    const containerH = lyricContainerHeightPx || 300;
    // 当前行中心对准可视区中心
    let scrollTop = targetIndex * h - containerH / 2 + h / 2;
    const maxScroll = Math.max(0, lyricLines.length * h - containerH);
    scrollTop = Math.max(0, Math.min(scrollTop, maxScroll));
    return Math.round(scrollTop);
  },

  syncLyric() {
    const { lyricLines, currentLyricIndex } = this.data;
    if (lyricLines.length === 0) return;

    const currentTime = this.bgAudio.currentTime * 1000 || 0;

    let targetIndex = -1;
    for (let i = 0; i < lyricLines.length; i++) {
      const nextTime = i < lyricLines.length - 1 ? lyricLines[i + 1].time : Infinity;
      if (currentTime >= lyricLines[i].time && currentTime < nextTime) {
        targetIndex = i;
        break;
      }
    }

    if (targetIndex !== currentLyricIndex && targetIndex !== -1) {
      const scrollTop = this.getLyricScrollTopPx(targetIndex);
      this.setData({
        currentLyricIndex: targetIndex,
        lyricScrollTop: scrollTop
      });
    }
  },

  // 显示/隐藏歌词弹窗，打开时测量容器高度（用于居中滚动）
  toggleLyric() {
    const showLyric = !this.data.showLyric;
    this.setData({ showLyric });
    if (showLyric) {
      setTimeout(() => this.measureLyricContainer(), 100);
    }
  },
  measureLyricContainer() {
    const query = wx.createSelectorQuery().in(this);
    query.select('.lyric-container').boundingClientRect();
    query.exec((res) => {
      if (res && res[0] && res[0].height > 0) {
        this.setData({ lyricContainerHeightPx: res[0].height });
      }
    });
  },

  // 输入框内容变化（不变）
  onInputChange(e) {
    this.setData({ searchKey: e.detail.value.trim() || '' });
  },

  // 搜索音乐（不变）
  searchMusic() {
    const { searchKey } = this.data;
    if (!searchKey) {
      wx.showToast({ title: '请输入歌曲名', icon: 'none' });
      return;
    }

    this.setData({ searching: true, searchingComplete: false });
    const url = `https://music.163.com/api/search/get/web?csrf_token=&s=${encodeURIComponent(searchKey)}&type=1&offset=0&total=true&limit=10`;
    
    request.get(url)
      .then(res => {
        let list = [];
        if (res.code === 200 && res.result?.songs) {
          list = res.result.songs.map(item => ({
            id: item.id,
            name: item.name,
            singer: item.artists[0]?.name || '未知',
            url: `http://music.163.com/song/media/outer/url?id=${item.id}.mp3`,
            duration: this.formatMsToMinSec(item.duration),
            durationSec: Math.floor((item.duration || 0) / 1000),
            coverImgUrl: `https://p2.music.126.net/6y-UleORITEDbvrOLV0Q8A==/5639395138885805.jpg`
          }));
        }
        this.setData({
          musicList: list,
          searching: false,
          searchingComplete: true
        });
      })
      .catch(err => {
        console.error('搜索失败：', err);
        this.setData({ searching: false, searchingComplete: true });
        wx.showToast({ title: '搜索失败', icon: 'none' });
      });
  },

  // 播放/暂停音乐（不变）
  playMusic(e) {
    const music = e.currentTarget.dataset.music || {};
    if (!music.id) return;

    const { currentMusic, isPlaying } = this.data;

    // 同一首歌：切换播放状态
    if (currentMusic.id === music.id) {
      isPlaying ? this.bgAudio.pause() : this.bgAudio.play();
      return;
    }

    // 切换歌曲：重置歌词与进度状态+获取新歌词
    this.setData({ 
      lyricLines: [], 
      currentLyricIndex: -1, 
      lyricScrollTop: 0,
      currentTime: 0,
      duration: music.durationSec || 0,
      isAudioReady: false
    });
    this.getLyric(music.id);

    // 播放新歌曲
    this.bgAudio.src = music.url;
    this.bgAudio.title = music.name;
    this.bgAudio.singer = music.singer;
    this.bgAudio.coverImgUrl = music.coverImgUrl;
    this.bgAudio.play();

    // 若有歌曲时长则预先显示（如搜索结果）
    const duration = music.durationSec || 0;
    const durationText = duration ? this.formatSecToDisplay(duration) : '0:00';
    this.setData({
      currentMusic: music,
      isPlaying: true,
      duration,
      durationText
    });
    app.globalData.currentMusic = music;
    app.globalData.isPlaying = true;
  },

  // 播放栏切换播放/暂停
  togglePlay() {
    this.data.isPlaying ? this.bgAudio.pause() : this.bgAudio.play();
  },

  // 进度条拖动：跳转到指定时间
  onProgressChange(e) {
    const position = parseFloat(e.detail.value) || 0;
    this.bgAudio.seek(position);
    this.setData({
      currentTime: position,
      currentTimeText: this.formatSecToDisplay(position)
    });
    // 同步歌词高亮与滚动
    const { lyricLines } = this.data;
    if (lyricLines.length === 0) return;
    let targetIndex = -1;
    const timeMs = position * 1000;
    for (let i = 0; i < lyricLines.length; i++) {
      const nextTime = i < lyricLines.length - 1 ? lyricLines[i + 1].time : Infinity;
      if (timeMs >= lyricLines[i].time && timeMs < nextTime) {
        targetIndex = i;
        break;
      }
    }
    if (targetIndex !== -1) {
      const scrollTop = this.getLyricScrollTopPx(targetIndex);
      this.setData({ currentLyricIndex: targetIndex, lyricScrollTop: scrollTop });
    }
  },

  // 点击某句歌词：从该句时间点开始播放，并居中该行
  onLyricTap(e) {
    const timeMs = e.currentTarget.dataset.time;
    if (timeMs == null) return;
    const timeSec = timeMs / 1000;
    this.bgAudio.seek(timeSec);
    this.setData({
      currentTime: timeSec,
      currentTimeText: this.formatSecToDisplay(timeSec)
    });
    const index = e.currentTarget.dataset.index;
    if (index != null && index >= 0) {
      const scrollTop = this.getLyricScrollTopPx(index);
      this.setData({ currentLyricIndex: index, lyricScrollTop: scrollTop });
    }
  },

  // 将秒数格式化为 分:秒 显示
  formatSecToDisplay(sec) {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  },

  // 毫秒转 分:秒（不变）
  formatMsToMinSec(ms) {
    const totalSec = Math.floor((ms || 0) / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  },

  // 页面卸载：无手动解绑（避免报错）
  onUnload() {}
});