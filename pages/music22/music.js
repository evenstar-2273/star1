// pages/index/index.js
Page({

  /**
   * 页面的初始数据
   */
  data: {
    // 音乐数据
    songList: [
      {
        id: 1,
        title: "海阔天空",
        artist: "Beyond",
        cover: "https://p11-doubao-search-sign.byteimg.com/labis/4b72e112d5f76e6893fee627c1ed2242~tplv-be4g95zd3a-image.jpeg?rk3s=542c0f93&x-expires=1779687069&x-signature=Jt6UPkfBlqGY3ubt35DOfq5CbbI%3D",
        url: "https://example.com/music1.mp3", // 模拟URL
        duration: "5:26"
      },
      {
        id: 2,
        title: "稻香",
        artist: "周杰伦",
        cover: "https://p11-doubao-search-sign.byteimg.com/labis/479063d9c8b92a10e6c2dff2464ab155~tplv-be4g95zd3a-image.jpeg?rk3s=542c0f93&x-expires=1779687069&x-signature=CpqgILuHMAnnZuN%2Fey21Mqp00pE%3D",
        url: "https://example.com/music2.mp3", // 模拟URL
        duration: "3:30"
      },
      {
        id: 3,
        title: "平凡之路",
        artist: "朴树",
        cover: "https://p11-doubao-search-sign.byteimg.com/labis/8d4176f76ff592e5444d5e45b01fa094~tplv-be4g95zd3a-image.jpeg?rk3s=542c0f93&x-expires=1779687069&x-signature=0KCYE5ZNCCIN90Xqx8eIAmdqOnQ%3D",
        url: "https://example.com/music3.mp3", // 模拟URL
        duration: "4:38"
      },
      {
        id: 4,
        title: "晴天",
        artist: "周杰伦",
        cover: "https://p11-doubao-search-sign.byteimg.com/labis/3bfa2abc300642ea44a245bcbd0cf332~tplv-be4g95zd3a-image.jpeg?rk3s=542c0f93&x-expires=1779687069&x-signature=1sRZ%2FGN9C3Tfjn0WAXsK9UA7nAY%3D",
        url: "https://example.com/music4.mp3", // 模拟URL
        duration: "4:29"
      },
      {
        id: 5,
        title: "起风了",
        artist: "买辣椒也用券",
        cover: "https://p26-doubao-search-sign.byteimg.com/ecom-shop-material/jpeg_m_4d64bae48dd44e7cde62279b20abcd67_sx_361205_www800-800~tplv-be4g95zd3a-image.jpeg?rk3s=542c0f93&x-expires=1779687069&x-signature=sP3Uu%2FwhlNaLIk%2Fm9nkKkPfgmwA%3D",
        url: "https://example.com/music5.mp3", // 模拟URL
        duration: "5:23"
      },
      {
        id: 6,
        title: "夜曲",
        artist: "周杰伦",
        cover: "https://p26-doubao-search-sign.byteimg.com/ecom-shop-material/jpeg_m_44a69d6159d49e90b8aa18e1c0b80ba5_sx_405219_www800-800~tplv-be4g95zd3a-image.jpeg?rk3s=542c0f93&x-expires=1779687069&x-signature=8sIyhkdCoiSzCLez9mBDETHI2m0%3D",
        url: "https://example.com/music6.mp3", // 模拟URL
        duration: "3:57"
      },
      {
        id: 7,
        title: "成都",
        artist: "赵雷",
        cover: "https://p26-doubao-search-sign.byteimg.com/ecom-shop-material/jpeg_m_5eab1d41f0fd074ad12db1c719530b60_sx_575627_www800-800~tplv-be4g95zd3a-image.jpeg?rk3s=542c0f93&x-expires=1779687069&x-signature=qn0xTf8FqR7ybE9ttwc3Rnpp%2FD8%3D",
        url: "https://example.com/music7.mp3", // 模拟URL
        duration: "5:28"
      },
      {
        id: 8,
        title: "七里香",
        artist: "周杰伦",
        cover: "https://p26-doubao-search-sign.byteimg.com/ecom-shop-material/jpeg_m_eb48ab271bb51183c8ed001541d1f25d_sx_281658_www800-800~tplv-be4g95zd3a-image.jpeg?rk3s=542c0f93&x-expires=1779687069&x-signature=3aQe%2F%2FiAKbHXt0J8pTGzi2T4uZw%3D",
        url: "https://example.com/music8.mp3", // 模拟URL
        duration: "4:57"
      }
    ],
    
    // 播放器状态
    currentSongIndex: 0,
    currentSong: {},
    isPlaying: false,
    volume: 0.8,
    isMuted: false,
    playMode: 'sequence', // 'sequence', 'repeat', 'random'
    isShuffled: false,
    progress: 0,
    currentTime: '00:00',
    totalTime: '00:00',
    statusText: '准备就绪',
    
    // 搜索相关
    searchInput: '',
    sourceIndex: 0,
    sourceOptions: ['QQ音乐', '网易云', '酷狗']
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function (options) {
    this.initPlayer();
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function () {
    // 页面显示时恢复播放状态
    if (this.data.isPlaying) {
      this.playSong();
    }
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide: function () {
    // 页面隐藏时暂停播放
    if (this.data.isPlaying) {
      this.pauseSong();
    }
  },

  /**
   * 初始化播放器
   */
  initPlayer: function() {
    // 设置初始音量
    this.setData({
      currentSong: this.data.songList[0],
      statusText: '准备就绪'
    });
    
    // 加载第一首歌曲
    this.loadSong(0);
  },

  /**
   * 加载歌曲
   */
  loadSong: function(index) {
    const song = this.data.songList[index];
    
    // 更新播放器状态
    this.setData({
      currentSongIndex: index,
      currentSong: song,
      statusText: `已加载: ${song.title} - ${song.artist}`,
      progress: 0,
      currentTime: '00:00',
      totalTime: song.duration
    });
    
    // 模拟加载完成
    setTimeout(() => {
      this.setData({
        statusText: this.data.isPlaying ? '正在播放' : '已暂停'
      });
    }, 500);
  },

  /**
   * 播放歌曲
   */
  playSong: function() {
    const audioPlayer = wx.createInnerAudioContext();
    audioPlayer.src = this.data.currentSong.url;
    audioPlayer.volume = this.data.volume;
    audioPlayer.muted = this.data.isMuted;
    
    audioPlayer.onPlay(() => {
      this.setData({
        isPlaying: true,
        statusText: '正在播放'
      });
    });
    audioPlayer.onError((error) => {
      console.error('播放失败:', error);
      this.setData({
        statusText: '播放失败，请检查音频文件',
        isPlaying: false
      });
    });
    
    // 执行播放
    audioPlayer.play();
  },

  /**
   * 暂停歌曲
   */
  pauseSong: function() {
    const audioPlayer = wx.createInnerAudioContext();
    audioPlayer.pause();
    
    this.setData({
      isPlaying: false,
      statusText: '已暂停'
    });
  },

  /**
   * 切换播放/暂停
   */
  togglePlay: function() {
    if (this.data.isPlaying) {
      this.pauseSong();
    } else {
      this.playSong();
    }
  },

  /**
   * 播放上一首歌曲
   */
  playPrevSong: function() {
    let newIndex;
    
    if (this.data.playMode === 'random' && this.data.isShuffled) {
      // 随机播放模式
      newIndex = this.getRandomIndex();
    } else {
      // 顺序或单曲循环模式
      newIndex = this.data.currentSongIndex - 1;
      if (newIndex < 0) {
        newIndex = this.data.songList.length - 1;
      }
    }
    
    this.loadSong(newIndex);
    
    if (this.data.isPlaying) {
      this.playSong();
    }
  },

  /**
   * 播放下一首歌曲
   */
  playNextSong: function() {
    let newIndex;
    
    if (this.data.playMode === 'random' && this.data.isShuffled) {
      // 随机播放模式
      newIndex = this.getRandomIndex();
    } else {
      // 顺序或单曲循环模式
      newIndex = this.data.currentSongIndex + 1;
      if (newIndex >= this.data.songList.length) {
        newIndex = 0;
      }
    }
    
    this.loadSong(newIndex);
    
    if (this.data.isPlaying) {
      this.playSong();
    }
  },

  /**
   * 获取随机索引（不重复当前歌曲）
   */
  getRandomIndex: function() {
    if (this.data.songList.length <= 1) return 0;
    
    let randomIndex;
    do {
      randomIndex = Math.floor(Math.random() * this.data.songList.length);
    } while (randomIndex === this.data.currentSongIndex);
    
    return randomIndex;
  },

  /**
   * 切换静音
   */
  toggleMute: function() {
    this.setData({
      isMuted: !this.data.isMuted
    });
  },

  /**
   * 切换随机播放
   */
  toggleShuffle: function() {
    this.setData({
      isShuffled: !this.data.isShuffled
    });
    
    if (this.data.isShuffled) {
      this.setData({
        playMode: 'random'
      });
    }
  },

  /**
   * 切换重复播放
   */
  toggleRepeat: function() {
    if (this.data.playMode === 'sequence') {
      this.setData({
        playMode: 'repeat'
      });
    } else if (this.data.playMode === 'repeat') {
      this.setData({
        playMode: 'sequence'
      });
    }
  },

  /**
   * 设置播放模式
   */
  setPlayMode: function(e) {
    const mode = e.currentTarget.dataset.mode;
    this.setData({
      playMode: mode,
      isShuffled: mode === 'random'
    });
  },

  /**
   * 格式化时间
   */
  formatTime: function(seconds) {
    if (isNaN(seconds)) return '00:00';
    
    const minutes = Math.floor(seconds / 60);
    seconds = Math.floor(seconds % 60);
    
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  },

  /**
   * 进度条点击事件
   */
  onProgressTap: function(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = (e.touches[0].clientX - rect.left) / rect.width;
    
    // 模拟进度更新
    this.setData({
      progress: pos * 100,
      currentTime: this.formatTime(pos * 300) // 假设总时长为300秒
    });
  },

  /**
   * 音量滑块变化事件
   */
  onVolumeChange: function(e) {
    const volume = parseFloat(e.detail.value);
    this.setData({
      volume: volume,
      isMuted: volume === 0
    });
  },

  /**
   * 音频播放事件
   */
  onAudioPlay: function() {
    this.setData({
      isPlaying: true,
      statusText: '正在播放'
    });
  },

  /**
   * 音频暂停事件
   */
  onAudioPause: function() {
    this.setData({
      isPlaying: false,
      statusText: '已暂停'
    });
  },

  /**
   * 音频时间更新事件
   */
  onTimeUpdate: function(e) {
    const currentTime = e.detail.currentTime;
    const duration = e.detail.duration || 300; // 默认300秒
    const progress = (currentTime / duration) * 100;
    
    this.setData({
      progress: progress,
      currentTime: this.formatTime(currentTime),
      totalTime: this.formatTime(duration)
    });
  },

  /**
   * 音频播放结束事件
   */
  onSongEnded: function() {
    switch (this.data.playMode) {
      case 'sequence':
        // 顺序播放，播放下一首
        if (this.data.currentSongIndex < this.data.songList.length - 1) {
          this.playNextSong();
        } else {
          // 播放列表结束
          this.setData({
            isPlaying: false,
            statusText: '播放列表已结束'
          });
        }
        break;
        
      case 'repeat':
        // 单曲循环
        this.playSong();
        break;
        
      case 'random':
        // 随机播放
        this.playNextSong();
        break;
    }
  },

  /**
   * 音频错误事件
   */
  onAudioError: function(e) {
    console.error('音频错误:', e);
    this.setData({
      statusText: '播放失败，请检查音频文件',
      isPlaying: false
    });
  },

  /**
   * 歌曲点击事件
   */
  onSongTap: function(e) {
    const index = e.currentTarget.dataset.index;
    this.loadSong(index);
    this.playSong();
  },

  /**
   * 搜索输入事件
   */
  onSearchInput: function(e) {
    this.setData({
      searchInput: e.detail.value
    });
  },

  /**
   * 搜索确认事件
   */
  onSearchConfirm: function() {
    if (!this.data.searchInput.trim()) return;
    
    this.setData({
      statusText: `正在搜索: ${this.data.searchInput}`
    });
    
    // 模拟搜索结果
    setTimeout(() => {
      this.setData({
        statusText: `搜索完成: ${this.data.searchInput}`
      });
    }, 1000);
  },

  /**
   * 音源切换事件
   */
  onSourceChange: function(e) {
    this.setData({
      sourceIndex: e.detail.value
    });
  },

  /**
   * 查看更多歌曲
   */
  viewMoreSongs: function() {
    wx.showToast({
      title: '查看更多歌曲',
      icon: 'none'
    });
  }
})