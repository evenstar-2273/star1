// pages/weater/weater.js
const request = require('../../utils/request');
Page({
  /**
   * 页面的初始数据
   */
  data: {
    pass:'1898',
    showMenu: false,
    background:'background: linear-gradient(180deg, rgba(103, 225, 210, 1) 10%, rgba(84, 168, 255, .8) 100%);',
    backgroundNight:'background: linear-gradient(180deg, rgba(40, 34, 119, 1) 46%, rgba(40, 34, 119, 0.39) 100%);',
    key: 'cc999dd8ec4ec8f8ccc44cd366ab7962',
    txKey:'FUBBZ-K5QWG-QOWQE-QYPD6-5UY23-J2F67',
    weaterInfo: {},
    weaterLives:{},
    city: '',
    cityName: '',
    isDay:true,
    curentDate: (new Date().getMonth() + 1) + '/' + new Date().getDate(),
    // isDay:false,
    iconMap:{
      '雨':'/images/yu.png',
      '雷阵雨':'/images/leizhenyu.png',
      '晴':'/images/qing.png',
      '多云':'/images/sunIcon.png',
      '阴':'/images/sunIcon.png',
      '风':'/images/ying.png',
    },
    todayInfo:[
      {
        title:'空气湿度',
        value:'60%',
        icon:'shidu'
      },
      {
        title:'风向风力',
        value:'东风2级',
        icon:'feng'
      },
      {
        title:'气温',
        value:'31-35°C',
        icon:'qiwen'
      },
    ],
    weaterList:[
      {
        date:'7/20',
        icon:'sunIcon',
        nighttemp:'34',
        daytemp:'37',
        dayweather:'晴',
        nightweather:'晴',
      },
      {
        date:'7/20',
        icon:'sunIcon',
        nighttemp:'34',
        daytemp:'37',
        dayweather:'晴',
        nightweather:'晴',
      },
      {
        date:'7/20',
        icon:'sunIcon',
        nighttemp:'34',
        daytemp:'37',
        dayweather:'晴',
        nightweather:'多云',
      },
      {
        date:'7/20',
        icon:'sunIcon',
        nighttemp:'34',
        daytemp:'37',
        dayweather:'晴',
        nightweather:'晴',
      },
    ],
    centerIcon:'',
    // 弹窗显示状态
    showPwdModal: false,
    // 密码输入框聚焦状态
    inputFocus: false,
    // 原始密码（字符串）
    password: '',
    // 拆分后的密码数组（用于显示4个框）
    pwdArr: ['', '', '', '']
  },
   /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    this.getLocationInfo()
    this.isDayTime()
  },
  getLocationInfo() {
    wx.showLoading()
    wx.getLocation({
      // isHighAccuracy:true,
      type: 'wgs84',
      success: (res) => {
        const latitude = res.latitude
        const longitude = res.longitude
        let location = longitude + ',' + latitude
        this.getCityInfo(location)
      }
    })
  },

  // 通过经纬度获取城市信息
  getCityInfo(location) {
    let url = `https://restapi.amap.com/v3/geocode/regeo?key=${this.data.key}&location=${location}`
    request.get(url).then(res => {
      let adcode = res.regeocode.addressComponent.adcode
      this.getWeater(adcode)
      this.getWeater(adcode, 'base')
      this.setData({
        cityName: `${res.regeocode.addressComponent.district}`
      })
    })
  },
  getWeater(adcode, type = 'all') {
    let url = `https://restapi.amap.com/v3/weather/weatherInfo?extensions=${type}&key=${this.data.key}&city=${adcode}`
    request.get(url).then(res => {
      // 未来天气
      let weaterList;
      if (res.forecasts) {
        let weater = res?.forecasts[0]
        weaterList = weater.casts
        let weekMap = {
          '1':'周一',
          '2':'周二',
          '3':'周三',
          '4':'周四',
          '5':'周五',
          '6':'周六',
          '7':'周日',
        }
        for(let item of weaterList){
          item.icon = this.getIcon(true, item.dayweather)
          item.date =  item.date.slice(5)
          item.week = weekMap[item.week]
        }
        // 时间处理
        weaterList[0].date = '今天'
        weaterList[1].date = '明天'
        this.setData({
          weaterInfo: weater?.casts[0],
          weaterList:weaterList
        })
      }
      // 实时天气
      if (res.lives) {
        let weater = res?.lives[0]
        // 设置中间天气图标
        console.log(this.data.weaterList);
        this.data.todayInfo[2].value = this.data.weaterList[0].nighttemp + '-' + this.data.weaterList[0].daytemp +'°C'
        this.data.todayInfo[0].value = weater.humidity + '%'
        this.data.todayInfo[1].value = weater.winddirection + '风' + parseInt(weater.windpower.match(/(\d+)/)[0], 10) + '级'
        this.setData({
          weaterLives: weater,
          todayInfo:this.data.todayInfo
        })
        this.setIcon()
      }
    }).finally(_=>{
      wx.hideLoading()
    })
  },
  // 设置中间图标
  setIcon(){
    if(!this.data.isDay){
      this.setData({
        centerIcon:'/images/nightIcon.png',
      })
    }else{
      this.setData({
        centerIcon: this.getIcon()
      })
    }
  },
  getIcon(short = false , wea = this.data.weaterLives.weather){
    let icon = ''
    if(wea == '晴'){
      icon = '/images/qing.png'
    }else if(wea == '阴'){
      icon = '/images/sunIcon.png'
    }else if(String(wea).includes('风')){
      icon = '/images/ying.png'
    }else if(String(wea).includes('雨')){
      icon = '/images/yu.png'
    }else if(String(wea).includes('雷')){
      icon = '/images/leizhenyu.png'
    }else if(String(wea).includes('雪')){
      icon = '/images/xue.png'
    }else{
      icon = '/images/sunIcon.png'
    }
    if(short){
      icon = icon.slice(8)
      icon = icon.slice(0,-4)
    }
    return icon
  },
  change1(){
    wx.navigateTo({
      url: '/packageWork/pages/search/search',
    })
  },
  change(){
    wx.navigateTo({
      url: '/pages/music/music',
    })
    this.setData({
      // isDay:!this.data.isDay
    })
    this.setIcon()
  },

  isDayTime() {
    const hour = new Date().getHours(); 
    this.setData({
      isDay: hour >= 6 && hour < 17
    })
  },
  fetchWeather() {
    wx.request({
      url: 'https://your-weather-api.com',
      data: {
        location: 'beijing'
      },
      success: res => {
        this.setData({
          weather: res.data
        })
      }
    })
  },
  // 定义一个方法来拼接路径
  getIconPath(icon) {
    return `/images/${icon}.png`;
  },

  // 切换菜单显示状态
  toggleMenu() {
    this.setData({
      showMenu: !this.data.showMenu
    });
  },
  
  // 导航到搜索页面
  navigateToSearch() {
    wx.navigateTo({
      url: '/packageWork/pages/search/search',
    });
    this.setData({ showMenu: false });
  },

  // 八点半工时计算入口
  navigateToWorkTime() {
    wx.navigateTo({
      url: '/packageWork/pages/workTime/workTime',
    });
    this.setData({ showMenu: false });
  },
  
  // 导航到音乐页面
  navigateToMusic() {
    wx.navigateTo({
      url: '/pages/music/music',
    });
    this.setData({ showMenu: false });
  },

  // 隐藏菜单（点击页面其他区域时触发）
  hideMenu() {
    if (this.data.showMenu) {
      this.setData({
        showMenu: false
      });
    }
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {

  },
   // 打开密码弹窗
   openPwdModal() {
    this.setData({
      showPwdModal: true
    });
    // 延迟聚焦（确保弹窗渲染完成）
    setTimeout(() => {
      this.setData({ inputFocus: true });
    }, 100);
  },

  // 关闭密码弹窗（点击蒙层）
  closePwdModal() {
    this.setData({
      showPwdModal: false,
      password: '',
      pwdArr: ['', '', '', ''],
      inputFocus: false
    });
  },

  // 空方法：阻止弹窗内容点击冒泡到蒙层
  noop() {},

  // 点击密码框区域聚焦输入框（核心新增）
  focusPwdInput() {
    this.setData({ inputFocus: true });
  },

  // 输入框失焦时重新聚焦（防止键盘收起）
  onPwdBlur() {
    if (this.data.showPwdModal) {
      this.setData({ inputFocus: true });
    }
  },

  // 监听密码输入
  onPwdInput(e) {
    const val = e.detail.value || '';
    // 拆分密码为4位数组（不足补空，超过截断）
    const pwdArr = val.split('').slice(0, 4);
    while (pwdArr.length < 4) {
      pwdArr.push('');
    }

    this.setData({
      password: val,
      pwdArr
    });

    // 输入4位后自动确认（可选）
    if (val.length === 4) {
      this.confirmPwd();
    }
  },

  // 清空密码
  clearPwd() {
    this.setData({
      password: '',
      pwdArr: ['', '', '', '']
    });
    // 清空后保持聚焦
    this.focusPwdInput();
  },

  // 确认密码
  confirmPwd() {
    const { password, pass } = this.data;
    if (password.length !== 4) {
      wx.showToast({
        title: '请输入4位密码',
        icon: 'none'
      });
      return;
    }else if(password != pass){
      wx.showToast({
        title: '密码错误',
        icon: 'none'
      });
      this.clearPwd()
      return;
    }

    // 密码验证逻辑（示例）
    // wx.showToast({
    //   title: `密码验证成功`,
    //   icon: 'success'
    // });
    wx.navigateTo({
      url: '/pages/name/name',
    });
    // 验证通过后关闭弹窗
    this.closePwdModal();
  },
  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {

  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {

  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {

  }
})