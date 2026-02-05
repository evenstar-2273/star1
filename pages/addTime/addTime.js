Page({
  data: {
    hour: '',       // 单次输入小时
    minute: '',     // 单次输入分钟
    addCount: 0,    // 累加次数
    totalHour: 0,   // 总小时
    totalMinute: 0  // 总分钟
  },

  // 监听小时输入
  onHourInput(e) {
    this.setData({
      hour: e.detail.value
    });
  },

  // 监听分钟输入
  onMinuteInput(e) {
    this.setData({
      minute: e.detail.value
    });
  },

  // 累加按钮点击事件
  handleAdd() {
    let { hour, minute, totalHour, totalMinute, addCount } = this.data;
    // 转为数字，空值处理为0
    hour = Number(hour) || 0;
    minute = Number(minute) || 0;

    // 分钟累加后换算小时
    totalMinute += minute;
    totalHour += hour + Math.floor(totalMinute / 60);
    totalMinute = totalMinute % 60;

    // 更新累加次数和总工时
    this.setData({
      addCount: addCount + 1,
      totalHour,
      totalMinute,
      // 累加后清空输入框
      hour: '',
      minute: ''
    });
  },

  // 清空按钮点击事件
  handleClear() {
    this.setData({
      hour: '',
      minute: '',
      addCount: 0,
      totalHour: 0,
      totalMinute: 0
    });
  }
});