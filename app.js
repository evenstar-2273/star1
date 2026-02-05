App({
  globalData: {
    audioContext: null, // 全局音频上下文
    bgAudioManager: null, // 全局背景音频管理器
    isPlaying: false, // 全局播放状态
    currentMusic: {},     // 全局当前播放歌曲
    playProgress: 0,      // 全局播放进度（秒）
    lyricLines: [],       // 全局歌词数组
    currentLyricIndex: -1 // 全局当前歌词索引
  },
  // 页面卸载时销毁音频上下文
  onUnload() {
    this.globalData.audioContext.destroy();
  },
  onLaunch(options) {
    // 版本更新核心逻辑
    this.autoUpdate()
    // 初始化背景音频管理器（核心：替代innerAudioContext）
    // 初始化音频管理器（全局单例）
    if (!this.globalData.bgAudioManager) {
      this.globalData.bgAudioManager = wx.getBackgroundAudioManager();
    }
    const bgAudio = this.globalData.bgAudioManager;

    // 配置背景音频基础信息（必填，否则可能无法后台播放）
    bgAudio.title = "默认音乐";
    bgAudio.epname = "音乐播放器";
    bgAudio.singer = "未知歌手";
    bgAudio.coverImgUrl = "https://p2.music.126.net/6y-UleORITEDbvrOLV0Q8A==/5639395138885805.jpg"; // 封面图（必填）

    // 监听播放结束事件
    bgAudio.onEnded(() => {
      this.globalData.isPlaying = false;
      // 可选：自动播放下一首
      console.log("音乐播放结束（后台也能触发）");
    });

    // 监听播放/暂停状态变化
    bgAudio.onPlay(() => {
      this.globalData.isPlaying = true;
    });
    bgAudio.onPause(() => {
      this.globalData.isPlaying = false;
    });

    // 监听错误事件
    bgAudio.onError((err) => {
      console.error("背景音频错误：", err);
      this.globalData.isPlaying = false;
    });
  },


  autoUpdate() {
    const self = this
    if (!wx.canIUse('getUpdateManager')) {
      wx.showModal({
        title: '温馨提示',
        content: '当前微信版本过低，请升级到最新微信版本后重试。'
      })
      return
    }
    const updateManager = wx.getUpdateManager()

    // 重要：必须一开始就注册 onUpdateReady/onUpdateFailed，否则下载在用户点确认前就完成时会漏掉回调
    updateManager.onUpdateReady(function () {
      wx.hideLoading()
      wx.showModal({
        title: '更新提示',
        content: '新版本已准备好，是否重启应用？',
        showCancel: true,
        success(res) {
          if (res.confirm) {
            updateManager.applyUpdate()
          }
        }
      })
    })
    updateManager.onUpdateFailed(function () {
      wx.hideLoading()
      wx.showModal({
        title: '下载失败',
        content: '新版本下载失败，请删除当前小程序后重新搜索打开，或稍后重试。'
      })
    })

    // 检查是否有新版本（异步，冷启动时触发）
    updateManager.onCheckForUpdate(function (res) {
      if (res.hasUpdate) {
        wx.showLoading({ title: '正在检查更新...' })
        // 微信会在后台自动下载，下载完成后触发 onUpdateReady
      }
    })
  }
});