Page({
  data: {
    searchKey: '',
    musicList: [],
    searching: false,
    currentMusic: {}, // 当前播放音乐（默认加载ID=1805639523的歌曲）
    isPlaying: false,
    downloadedFiles: [],
    showDownloaded: false,

    // 歌词相关
    lyricList: [], // 解析后的纯歌词列表
    lyricTimeList: [], // 歌词时间戳（秒）
    currentLyricIndex: -1, // 当前高亮歌词索引
    currentLyricLine: '', // 滚动到的歌词ID
    lyricLoading: false, // 歌词加载状态

    // 播放进度相关
    currentTime: 0, // 当前播放时间（秒）
    duration: 0, // 音频总时长（秒）
    isDragging: false // 是否正在拖动进度条
  },

  app: null,
  bgAudio: null, // 全局背景音频管理器

  onLoad() {
    // 初始化全局音频管理器
    this.app = getApp();
    this.bgAudio = this.app.globalData.bgAudioManager;

    // 初始化默认播放歌曲（ID=1805639523）
    this.initDefaultMusic();

    // 绑定音频事件
    this.bindAudioEvents();
  },

  // 初始化默认歌曲（ID=1805639523）
  initDefaultMusic() {
    const defaultMusic = {
      id: 1805639523,
      name: "奇迹再现",
      singer: "毛华锋",
      url: "https://music.163.com/song/media/outer/url?id=1805639523.mp3",
      cover: "https://p1.music.126.net/6y-UleORITEDbvrOLV0Q8A==/109951168809413971.jpg"
    };
    this.setData({ currentMusic: defaultMusic });
    // 加载歌词
    this.getLyric(defaultMusic.id);
  },

  // 绑定音频事件
  bindAudioEvents() {
    const that = this;

    // 播放事件
    this.bgAudio.onPlay(() => {
      this.setData({ isPlaying: true });
      this.app.globalData.isPlaying = true;
    });

    // 暂停事件
    this.bgAudio.onPause(() => {
      this.setData({ isPlaying: false });
      this.app.globalData.isPlaying = false;
    });

    // 音频进度更新（同步歌词和进度条）
    this.bgAudio.onTimeUpdate(() => {
      if (!this.data.isDragging) { // 拖动时不更新
        const currentTime = this.bgAudio.currentTime;
        const duration = this.bgAudio.duration || 0;
        this.setData({ currentTime, duration });
        // 同步歌词
        this.syncLyric(currentTime);
      }
    });

    // 音频加载完成（获取总时长）
    this.bgAudio.onCanplay(() => {
      if (this.bgAudio.duration) {
        this.setData({ duration: this.bgAudio.duration });
      }
    });

    // 播放结束（自动下一曲）
    this.bgAudio.onEnded(() => {
      this.nextMusic();
    });

    // 音频错误
    this.bgAudio.onError((err) => {
      wx.showToast({ title: `播放失败：${err.errMsg}`, icon: 'none' });
      this.setData({ isPlaying: false });
    });
  },

  // 搜索音乐
  searchMusic() {
    if (!this.data.searchKey.trim()) {
      wx.showToast({ title: '请输入歌曲名', icon: 'none' });
      return;
    }
    this.setData({ searching: true, showDownloaded: false });

    // 模拟搜索结果（包含测试歌曲）
    setTimeout(() => {
      const mockMusicList = [
        {
          id: 1805639523,
          name: "奇迹再现",
          singer: "毛华锋",
          url: "https://music.163.com/song/media/outer/url?id=1805639523.mp3",
          cover: "https://p1.music.126.net/6y-UleORITEDbvrOLV0Q8A==/109951168809413971.jpg"
        },
        {
          id: 186016,
          name: "七里香",
          singer: "周杰伦",
          url: "https://music.163.com/song/media/outer/url?id=186016.mp3",
          cover: "https://p1.music.126.net/6y-UleORITEDbvrOLV0Q8A==/109951168809413971.jpg"
        }
      ];
      this.setData({
        musicList: mockMusicList.filter(item => 
          item.name.includes(this.data.searchKey) || item.singer.includes(this.data.searchKey)
        ),
        searching: false
      });
    }, 800);
  },

  // 播放音乐
  playMusic(e) {
    const music = e.currentTarget.dataset.music;
    const { currentMusic } = this.data;

    // 切换新歌曲
    if (currentMusic.id !== music.id) {
      this.setData({ 
        currentMusic: music,
        lyricList: [],
        lyricTimeList: [],
        currentLyricIndex: -1,
        currentTime: 0
      });
      // 更新背景音频信息
      this.bgAudio.title = music.name;
      this.bgAudio.singer = music.singer;
      this.bgAudio.coverImgUrl = music.cover;
      this.bgAudio.src = music.url;
      // 加载歌词
      this.getLyric(music.id);
    } else {
      // 同一首歌：切换播放/暂停
      this.togglePlay();
    }
  },

  // 播放/暂停切换
  togglePlay() {
    if (this.data.isPlaying) {
      this.bgAudio.pause();
    } else {
      this.bgAudio.play();
    }
  },

  // 上一曲
  prevMusic() {
    const { musicList, currentMusic } = this.data;
    if (musicList.length === 0) {
      wx.showToast({ title: '暂无更多歌曲', icon: 'none' });
      return;
    }
    // 找到当前歌曲索引
    const currentIndex = musicList.findIndex(item => item.id === currentMusic.id);
    // 上一曲索引（循环）
    const prevIndex = currentIndex === 0 ? musicList.length - 1 : currentIndex - 1;
    this.playMusic({ currentTarget: { dataset: { music: musicList[prevIndex] } } });
  },

  // 下一曲
  nextMusic() {
    const { musicList, currentMusic } = this.data;
    if (musicList.length === 0) {
      // 无搜索结果时，循环播放当前歌曲
      this.bgAudio.seek(0); // 回到开头
      this.bgAudio.play();
      return;
    }
    // 找到当前歌曲索引
    const currentIndex = musicList.findIndex(item => item.id === currentMusic.id);
    // 下一曲索引（循环）
    const nextIndex = currentIndex === musicList.length - 1 ? 0 : currentIndex + 1;
    this.playMusic({ currentTarget: { dataset: { music: musicList[nextIndex] } } });
  },

  // 获取歌词（适配ID=1805639523的接口返回）
  getLyric(songId) {
    this.setData({ lyricLoading: true });
    wx.request({
      url: `https://music.163.com/api/song/lyric?id=${songId}&lv=1&kv=1&tv=-1`,
      method: 'GET',
      success: (res) => {
        this.setData({ lyricLoading: false });
        if (res.data.code === 200 && res.data.lrc?.lyric) {
          // 解析歌词（兼容两位/三位毫秒：[00:00.00] 和 [00:00.000]）
          const { lyricList, lyricTimeList } = this.parseLyric(res.data.lrc.lyric);
          this.setData({ lyricList, lyricTimeList });
        } else {
          this.setData({ lyricList: ['暂无歌词'] });
        }
      },
      fail: (err) => {
        this.setData({ lyricLoading: false });
        wx.showToast({ title: '歌词加载失败', icon: 'none' });
        console.error('歌词请求失败：', err);
      }
    });
  },

  // 解析歌词（核心：适配两位/三位毫秒）
  parseLyric(lyricStr) {
    const lyricList = [];
    const lyricTimeList = [];
    // 正则：匹配 [00:00.00] 或 [00:00.000] 格式
    const reg = /\[(\d{2}):(\d{2})\.(\d{2,3})\]\s*(.*)/g;
    let match;

    while ((match = reg.exec(lyricStr)) !== null) {
      const minute = parseInt(match[1]);
      const second = parseInt(match[2]);
      const millisecond = parseInt(match[3]);
      // 转换为总秒数（处理两位毫秒：*10；三位毫秒：直接用）
      const time = minute * 60 + second + (match[3].length === 2 ? millisecond * 10 : millisecond) / 1000;
      const text = match[4].trim() || '';
      if (text && text !== '作词 : 无' && text !== '作曲 : 无') { // 过滤空歌词和无作词/作曲
        lyricTimeList.push(time);
        lyricList.push(text);
      }
    }
    return { lyricList, lyricTimeList };
  },

  // 同步歌词滚动
  syncLyric(currentTime) {
    const { lyricTimeList, currentLyricIndex } = this.data;
    if (lyricTimeList.length === 0) return;

    // 找到当前时间对应的歌词索引
    let index = -1;
    for (let i = 0; i < lyricTimeList.length; i++) {
      // 当前时间 >= 歌词时间，且小于下一句歌词时间（或最后一句）
      if (currentTime >= lyricTimeList[i] && 
          (i === lyricTimeList.length - 1 || currentTime < lyricTimeList[i + 1])) {
        index = i;
        break;
      }
    }

    // 索引变化时更新（避免频繁渲染）
    if (index !== -1 && index !== currentLyricIndex) {
      this.setData({
        currentLyricIndex: index,
        currentLyricLine: `line${index}` // 滚动到当前歌词
      });
    }
  },

  // 格式化时间（秒 → 分:秒，如 125 → 02:05）
  formatTime(seconds) {
    if (isNaN(seconds)) return '00:00';
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  },

  // 进度条拖动开始（暂停时间同步）
  onProgressTouchStart() {
    this.setData({ isDragging: true });
  },

  // 进度条拖动结束（更新播放进度）
  onProgressTouchEnd(e) {
    const value = e.detail.value;
    this.bgAudio.seek(value); // 跳转到指定进度
    this.setData({ 
      currentTime: value,
      isDragging: false
    });
    // 同步歌词
    this.syncLyric(value);
  },

  // 进度条值变化（仅拖动时更新UI）
  onProgressChange(e) {
    if (this.data.isDragging) {
      this.setData({ currentTime: e.detail.value });
    }
  },

  // 输入框内容变化
  onInputChange(e) {
    this.setData({ searchKey: e.detail.value });
  },

  // 下载音乐
  downloadMusic(e) {
    const { url, name, id } = e.currentTarget.dataset;
    wx.showLoading({ title: '下载中...' });

    wx.downloadFile({
      url: url,
      success: (res) => {
        if (res.statusCode === 200) {
          const savePath = `${wx.env.USER_DATA_PATH}/${name}_${id}.mp3`;
          const fs = wx.getFileSystemManager();
          fs.saveFile({
            tempFilePath: res.tempFilePath,
            filePath: savePath,
            success: () => {
              wx.hideLoading();
              wx.showToast({ title: '下载成功', icon: 'success' });
            },
            fail: (err) => {
              wx.hideLoading();
              wx.showToast({ title: '保存失败', icon: 'none' });
              console.error('保存失败：', err);
            },
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        wx.showToast({ title: '下载失败', icon: 'none' });
        console.error('下载失败：', err);
      },
    });
  },

  // 获取已下载文件
  getDownloadedFiles() {
    wx.showLoading({ title: '加载中...' });
    const fs = wx.getFileSystemManager();

    fs.readdir({
      dirPath: wx.env.USER_DATA_PATH,
      success: (res) => {
        wx.hideLoading();
        const mp3Files = res.files.filter(file => file.endsWith('.mp3')).map(file => ({
          name: file.replace(/_\d+\.mp3$/, ''), // 提取文件名（去掉ID后缀）
          path: `${wx.env.USER_DATA_PATH}/${file}`,
          id: file.match(/_(\d+)\.mp3$/)[1] // 提取歌曲ID
        }));
        this.setData({
          downloadedFiles: mp3Files,
          showDownloaded: true
        });
      },
      fail: (err) => {
        wx.hideLoading();
        wx.showToast({ title: '加载失败', icon: 'none' });
        console.error('读取文件失败：', err);
      }
    });
  },

  // 播放本地文件
  playLocalFile(e) {
    const { path, name } = e.currentTarget.dataset;
    const localMusic = {
      id: 'local_' + path,
      name: name,
      singer: '本地文件',
      url: path,
      cover: "https://p1.music.126.net/6y-UleORITEDbvrOLV0Q8A==/109951168809413971.jpg"
    };

    this.setData({
      currentMusic: localMusic,
      lyricList: [],
      lyricTimeList: [],
      currentLyricIndex: -1,
      currentTime: 0
    });

    // 更新背景音频
    this.bgAudio.title = name;
    this.bgAudio.singer = '本地文件';
    this.bgAudio.coverImgUrl = localMusic.cover;
    this.bgAudio.src = path;
    // 本地文件无歌词
    this.setData({ lyricList: ['本地文件暂无歌词'] });
  },

  // 导出文件
  exportFile(e) {
    const { path, name } = e.currentTarget.dataset;
    wx.showToast({ title: '音频文件无法直接导出到相册', icon: 'none', duration: 3000 });
  },

  // 页面卸载时移除事件监听
  onUnload() {
    this.bgAudio.offPlay();
    this.bgAudio.offPause();
    this.bgAudio.offTimeUpdate();
    this.bgAudio.offEnded();
    this.bgAudio.offError();
  }
});