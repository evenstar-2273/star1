// 导入读数据用 xlsx（小程序无 Blob，xlsx-populate 会报错）；导出写数据用 xlsx-populate
const XLSX = require('../../utils/xlsx.min.js');
const XlsxPopulate = require('../../utils/xlsx-populate.min.js');
const {formatTimeExport} = require('../../../utils/util.js');

Page({
  data: {
    workDaysContainerHeightRpx: 440, // 由 onReady 根据可视区域动态计算
    importUserName:'',//姓名
    sumDetail: '',
    isDetailModalShow: false, // 明细弹窗显示状态
    dailyWorkTimeList: [], // 每日工时明细数据
    workDays: [], // 初始化为空，在onLoad中动态生成最近5个工作日
    // 上午请假临界值 9:10，9:10 后打卡算上午请假
    tenOClockMinutes: 9 * 60 + 10, // 9:10
    nineOClockMinutes: 9 * 60,
    totalTotalMinutes: 0,
    totalHours: 0,
    totalMinutes: 0,
    over830Days: 0,
    deductMinutes: 0,
    deductTimeStr: '0小时',
    criticalDate: new Date('2025-12-14').getTime(),
    standardMinutesPerDay: 480, // 每日标准工时8小时=480分钟
    validDays: 0,
    workdayValidDays: 0,
    legalWeekendDays: 0,
    totalStandardTime: '0小时',
    totalDiffMinutes: 0,
    totalDiffType: 'equal',
    totalDiffText: '未计算',
    totalDiffSurplusHours: '',
    totalDiffSurplusMinutes: '',
    // 午休判断基准时间（12:00-14:00）
    noonStartMinutes: 12 * 60, // 720分钟
    noonEndMinutes: 14 * 60, // 840分钟
    minWorkMinutes: 6 * 60, // 6小时=360分钟（仅工作日豁免用）
    // 2025+2026年法定节假日列表
    legalHolidays: [
      '2025-01-01', '2025-01-02', '2025-01-03', '2025-01-29', '2025-01-30', '2025-01-31',
      '2025-01-01', '2025-01-02', '2025-01-03', '2025-01-29', '2025-01-30', '2025-01-31',
      '2025-02-01', '2025-02-02', '2025-02-03', '2025-02-04', '2025-04-05', '2025-05-01',
      '2025-05-02', '2025-05-03', '2025-05-04', '2025-05-05', '2025-06-02', '2025-09-07',
      '2025-09-08', '2025-09-09', '2025-10-01', '2025-10-02', '2025-10-03', '2025-10-04',
      '2025-10-05', '2025-10-06', '2025-10-07', '2026-01-01', '2026-01-02', '2026-01-03',
      '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20', '2026-02-21', '2026-02-22',
      '2026-02-23', '2026-04-05', '2026-04-06', '2026-04-07', '2026-05-01', '2026-05-02',
      '2026-05-03', '2026-05-04', '2026-05-05', '2026-06-19', '2026-06-20', '2026-06-21',
      '2026-09-26', '2026-09-27', '2026-09-28', '2026-10-01', '2026-10-02', '2026-10-03',
      '2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07'
    ],
    // 2025+2026年补班工作日
    makeupWorkDays: [
      '2025-01-26', '2025-02-08', '2025-04-27', '2025-05-11', '2025-09-06', '2025-09-28',
      '2025-10-11', '2026-01-04', '2026-02-15', '2026-02-24', '2026-04-04', '2026-04-27',
      '2026-05-10', '2026-09-20', '2026-09-27', '2026-10-10'
    ],
    // 日期临界：2026-01-20 及之后用 08:30/17:30/20:30，此前用 9:00-18:00（与 search 一致）
    rulesThresholdDate: '2026-01-21',
    // 新增工时行弹窗：选择上下班时间
    showAddTimeModal: false,
    addModalDateLabel: '',
    addModalStartTime: '',
    addModalEndTime: '',
    addModalStartFocus: false
  },

  // 判断日期是否在 2026-01-20 及之后（用新规则 08:30/17:30/20:30）
  isDateAfterNewRules(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
    return dateStr >= this.data.rulesThresholdDate;
  },

  onLoad(options) {
    // 优先使用本地缓存的数据
    const cache = wx.getStorageSync('work_time_830_cache');
    if (cache && cache.workDays && Array.isArray(cache.workDays) && cache.workDays.length > 0) {
      this.setData({ workDays: cache.workDays });
      this.initData();
      this.setData({ importUserName: cache.importUserName || '' }); // initData 会清空，需恢复
      this.calculateTotal(); // 用纯数据直接计算
      return;
    }
    // 无缓存时，初始化最近5个工作日
    const recentWorkdays = this.getRecentWorkdays(5);
    this.setData({
      workDays: recentWorkdays
    });
    this.initData();
  },

  onReady() {
    // 延迟一帧再查，确保说明区/下方区已渲染出最终高度
    setTimeout(() => this.setWorkDaysContainerHeight(), 50);
  },

  // 根据设备可视区域高度 + 动态获取说明区/下方区高度，计算 .work-days-container 高度
  setWorkDaysContainerHeight() {
    const that = this;
    try {
      const sys = wx.getSystemInfoSync();
      const windowHeight = sys.windowHeight || 0;
      const windowWidth = sys.windowWidth || 750;
      if (!windowHeight) return;
      // 容器 padding 26rpx * 2，换算为 px
      const paddingPx = (26 * 2 * windowWidth) / 750;
      const query = wx.createSelectorQuery().in(this);
      query.select('.work-days-above').boundingClientRect();
      query.select('.work-days-below').boundingClientRect();
      query.exec((res) => {
        if (!res || res.length < 2 || !res[0] || !res[1]) {
          that._setWorkDaysContainerHeightFallback(windowHeight, windowWidth);
          return;
        }
        const abovePx = res[0].height || 0;
        const belowPx = res[1].height || 0;
        const containerPx = Math.max(100, windowHeight - abovePx - belowPx - paddingPx);
        const containerRpx = Math.max(200, Math.floor((containerPx * 750) / windowWidth) - 50);
        that.setData({ workDaysContainerHeightRpx: containerRpx });
      });
    } catch (e) {
      console.error('计算工时容器高度失败：', e);
      const sys = wx.getSystemInfoSync() || {};
      this._setWorkDaysContainerHeightFallback(sys.windowHeight || 0, sys.windowWidth || 750);
    }
  },
  _setWorkDaysContainerHeightFallback(windowHeight, windowWidth) {
    if (!windowHeight) return;
    const viewportHeightRpx = (windowHeight * 750) / windowWidth;
    const fixedAbove = 100 + 100 + 18 + 100;
    const fixedBelow = 92 + 18 + 280 + 80 + 80 + 120 + 52;
    const containerRpx = Math.max(200, Math.floor(viewportHeightRpx - fixedAbove - fixedBelow) - 50);
    this.setData({ workDaysContainerHeightRpx: containerRpx });
  },
  onClearAddModalStart() {
    this.setData({ addModalStartTime: '' });
  },
  onClearAddModalEnd() {
    this.setData({ addModalEndTime: '' });
  },

  // 保存工时数据到本地
  saveWorkDaysCache() {
    try {
      wx.setStorageSync('work_time_830_cache', {
        workDays: this.data.workDays,
        importUserName: this.data.importUserName || ''
      });
    } catch (e) {
      console.error('保存工时缓存失败：', e);
    }
  },

  // 1. 重构：获取最近5个工作日（倒序，最新的在最前面）
  getRecentWorkdays(n = 5) {
    const workdays = [];
    const today = new Date();
    let currentDate = new Date(today); // 从今天开始往前找

    // 格式化日期（复用）
    const formatDate = (date) => {
      const year = date.getFullYear();
      const month = this.padZero(date.getMonth() + 1);
      const day = this.padZero(date.getDate());
      const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const weekday = weekdays[date.getDay()];
      return `${year}/${month}/${day}\n${weekday}`;
    };

    // 检查是否为工作日（复用）
    const isWorkday = (date) => {
      const dateStr = `${date.getFullYear()}-${this.padZero(date.getMonth() + 1)}-${this.padZero(date.getDate())}`;
      const dayOfWeek = date.getDay();
      if (this.data.makeupWorkDays.includes(dateStr)) return true;
      if (this.data.legalHolidays.includes(dateStr)) return false;
      return dayOfWeek !== 0 && dayOfWeek !== 6;
    };

    // 收集n个工作日（最新的先入数组，天然倒序）；按日期临界决定默认上下班
    while (workdays.length < n) {
      if (isWorkday(currentDate)) {
        const dateStr = `${currentDate.getFullYear()}-${this.padZero(currentDate.getMonth() + 1)}-${this.padZero(currentDate.getDate())}`;
        const useNewRules = this.isDateAfterNewRules(dateStr);
        workdays.push({
          label: formatDate(currentDate),
          startTime: useNewRules ? '08:30' : '09:00',
          endTime: useNewRules ? '17:30' : '18:00'
        });
      }
      currentDate.setDate(currentDate.getDate() - 1); // 往前推一天
    }

    // 最终数组：最新的工作日在最前面（无需反转）
    return workdays;
  },

  initData() {
    this.setData({
      importUserName:'',
      totalTotalMinutes: 0,
      totalHours: 0,
      totalMinutes: 0,
      over830Days: 0,
      deductMinutes: 0,
      deductTimeStr: '0小时',
      validDays: 0,
      workdayValidDays: 0,
      legalWeekendDays: 0,
      totalStandardTime: '0小时',
      totalDiffMinutes: 0,
      totalDiffType: 'equal',
      totalDiffText: '未计算',
      totalDiffSurplusHours: '',
      totalDiffSurplusMinutes: '',
      dailyWorkTimeList: [],
      sumDetail: ''
    });
  },

  // 开关切换事件
  // onWorkTimeSwitchChange(e) {
  //   this.setData({
  //     workTimeStartAfter9: e.detail.value
  //   }, () => {
  //     // 开关切换后重新计算
  //     this.calculateTotal();
  //     wx.showToast({
  //       title: e.detail.value ? '已开启9点后算工时' : '已关闭9点后算工时',
  //       icon: 'success',
  //       duration: 1500
  //     });
  //   });
  // },

 // 确保formatMinutesToHourMinute函数能正确转换分钟数为“X小时Y分钟”（关键辅助函数）
formatMinutesToHourMinute(minutes) {
  if (minutes < 0) {
    const absMin = Math.abs(minutes);
    const hours = Math.floor(absMin / 60);
    const mins = absMin % 60;
    return `-${hours}小时${mins}分钟`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}小时${mins}分钟`;
},

  // 午休/总标准工时等只显示整数小时，不显示0分钟（如 2小时 而非 2小时0分钟）
  formatMinutesToHourNoZero(minutes) {
    if (minutes < 0) {
      const absMin = Math.abs(minutes);
      const hours = Math.floor(absMin / 60);
      const mins = absMin % 60;
      return mins === 0 ? `-${hours}小时` : `-${hours}小时${mins}分钟`;
    }
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins === 0 ? `${hours}小时` : `${hours}小时${mins}分钟`;
  },

  // 分钟转小数小时（超时扣除用）
  formatMinutesToDecimalHour(minutes) {
    if (minutes <= 0) return '0小时';
    const hours = (minutes / 60).toFixed(1);
    const hourStr = hours.endsWith('.0') ? hours.slice(0, -2) : hours;
    return `${hourStr}小时`;
  },

  // 时间字符串转分钟
  timeToMinutes(timeStr) {
    if (!timeStr || timeStr === '无打卡时间' || timeStr === '--') return 0;
    try {
      const [hours, minutes] = timeStr.split(':').map(Number);
      if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
        return 0;
      }
      return hours * 60 + minutes;
    } catch (e) {
      console.error('时间转分钟异常：', e);
      return 0;
    }
  },

  // 分钟转时间字符串（用于日志显示修正后的9点时间）
  minutesToTimeStr(minutes) {
    const hours = Math.floor(minutes / 60).toString().padStart(2, '0');
    const mins = (minutes % 60).toString().padStart(2, '0');
    return `${hours}:${mins}`;
  },

  // 判断日期类型
  getDateType(dateStr) {
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return 'unknown';

      const formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
      const dayOfWeek = date.getDay();

      if (this.data.legalHolidays.includes(formattedDate)) {
        return 'legal_holiday';
      }
      if (this.data.makeupWorkDays.includes(formattedDate)) {
        return 'makeup_workday';
      }
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        return 'weekend';
      }
      return 'normal_workday';
    } catch (e) {
      console.error('日期类型判断异常：', e);
      return 'unknown';
    }
  },

  // 判断两个时间区间是否有交叉
  isTimeRangeOverlap(start1, end1, start2, end2) {
    return start1 < end2 && end1 > start2;
  },

  // 计算午休扣除分钟数（区分工作日/周末规则）
  getRestMinutes(dateType, dateTime, startMinutes, endMinutes, rawWorkMinutes) {
    // 1. 判断是否与12:00-14:00交叉（所有类型先判断交叉）
    const hasOverlap = this.isTimeRangeOverlap(
      startMinutes,
      endMinutes,
      this.data.noonStartMinutes,
      this.data.noonEndMinutes
    );
    if (!hasOverlap) return 0; // 无交叉，无论什么类型都不扣

    // 2. 工作日：不足6小时不扣，≥6小时按规则扣
    if (dateType === 'normal_workday' || dateType === 'makeup_workday') {
      if (rawWorkMinutes < this.data.minWorkMinutes) return 0;
      return dateTime <= this.data.criticalDate ? 150 : 120;
    }

    // 3. 周末/节假日：交叉且工时≥5小时才扣1小时
    if (dateType === 'legal_holiday' || dateType === 'weekend') {
      if (rawWorkMinutes >= 5 * 60) { // 5小时 = 300分钟
        return 60;
      }
      return 0; // 不足5小时不扣
    }

    return 0;
  },

  // Excel导入
  importExcel() {
    const that = this;
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['xlsx', 'xls'],
      success(res) {
        const file = res.tempFiles[0];
        if (!file.name || !file.name.includes('上下班打卡')) {
          wx.showToast({ title: '选择的文件不正确', icon: 'none' });
          return;
        }
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'binary',
          success(data) {
            try {
              const workbook = XLSX.read(data.data, { type: 'binary' });
              const targetSheetName = workbook.SheetNames.includes('概况统计与打卡明细') ?
                '概况统计与打卡明细' : workbook.SheetNames[0];
              const worksheet = workbook.Sheets[targetSheetName];
              const CONFIG = {
                headerRow: 3,
                dateCol: 0,
                importUserName: 1,
                workTypeCol: 7,
                startTimeCol: 48,
                endTimeCol: 50,
                backupEndTimeCol: 9
              };
              const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
              const startDataRow = CONFIG.headerRow + 1;
              if (startDataRow > range.e.r) {
                wx.showToast({ title: 'Excel中无有效数据', icon: 'none' });
                return;
              }

              const workDays = [];
              let importedValidDays = 0;
              let importUserName = '';
              for (let r = startDataRow; r <= range.e.r; r++) {
                const getCellValue = (colIndex) => {
                  const cellAddress = XLSX.utils.encode_cell({ r, c: colIndex });
                  const cell = worksheet[cellAddress];
                  return cell ? (cell.v != null ? String(cell.v) : '').trim() : '';
                };
                const dateValue = getCellValue(CONFIG.dateCol);
                importUserName = getCellValue(CONFIG.importUserName);
                const workTypeValue = getCellValue(CONFIG.workTypeCol);
                let startTimeValue = getCellValue(CONFIG.startTimeCol);
                let endTimeValue = getCellValue(CONFIG.endTimeCol);
                const backupEndTime = getCellValue(CONFIG.backupEndTimeCol);

                if (workTypeValue.includes('休息')) continue;
                if (!dateValue) continue;
                if (!startTimeValue || startTimeValue === '--') startTimeValue = '无打卡时间';
                if (!endTimeValue || endTimeValue === '--') endTimeValue = backupEndTime || '无打卡时间';

                const startTime = that.formatTime(startTimeValue);
                const endTime = that.formatTime(endTimeValue);
                const label = dateValue.replace(/\s+/g, '\n');
                workDays.push({
                  label,
                  startTime: startTime || '无打卡时间',
                  endTime: endTime || '无打卡时间'
                });
                importedValidDays++;
              }

              that.setData({ importUserName });
              if (workDays.length === 0) {
                wx.showToast({ title: '无完整打卡数据（跳过无日期的行）', icon: 'none' });
                return;
              }
              that.setData({
                workDays,
                validDays: importedValidDays
              }, () => {
                that.calculateTotal();
                that.saveWorkDaysCache();
                wx.showToast({ title: `导入成功（共${importedValidDays}天数据）`, icon: 'success' });
              });
            } catch (e) {
              console.error('Excel解析失败：', e);
              wx.showToast({ title: `解析失败：${(e.message || '').slice(0, 20)}`, icon: 'none' });
            }
          },
          fail(err) {
            console.error('读取文件失败：', err);
            wx.showToast({
              title: '读取文件失败（请检查文件权限）',
              icon: 'none'
            });
          }
        });
      },
      fail(err) {
        console.error('选择文件失败：', err);
        wx.showToast({
          title: '取消选择或文件损坏',
          icon: 'none'
        });
      }
    });
  },

  // 时间格式化
  formatTime(timeValue) {
    if (!timeValue || timeValue === '--' || timeValue.trim() === '' || timeValue === '无打卡时间') return '无打卡时间';

    const trimmed = timeValue.trim();
    if (!trimmed.match(/^\d{1,2}:\d{2}$/)) return '无打卡时间';

    let [hour, minute] = trimmed.split(':');
    hour = hour.padStart(2, '0');
    if (parseInt(hour) < 0 || parseInt(hour) > 23 || parseInt(minute) < 0 || parseInt(minute) > 59) {
      return '无打卡时间';
    }
    return `${hour}:${minute}`;
  },

  // 时间选择器修改
  onStartPickerChange(e) {
    try {
      const index = e.currentTarget.dataset.index;
      const value = e.detail.value;
      const workDays = [...this.data.workDays];
      workDays[index].startTime = value;
      this.setData({ workDays }, () => this.calculateTotal());
    } catch (e) {
      console.error('上班时间选择异常：', e);
    }
  },

  onEndPickerChange(e) {
    try {
      const index = e.currentTarget.dataset.index;
      const value = e.detail.value;
      const workDays = [...this.data.workDays];
      workDays[index].endTime = value;
      this.setData({ workDays }, () => this.calculateTotal());
    } catch (e) {
      console.error('下班时间选择异常：', e);
    }
  },

  // 删除某一行工时，删除后自动计算工时
  onDeleteWorkDay(e) {
    const index = parseInt(e.currentTarget.dataset.index, 10);
    if (isNaN(index) || index < 0) return;
    const workDays = this.data.workDays.filter((_, i) => i !== index);
    this.setData({ workDays }, () => this.calculateTotal());
  },

// 核心计算逻辑
calculateTotal() {
  try {
    const {
      workDays,
      noonStartMinutes: configNoonStart = 12 * 60, 
      noonEndMinutes: configNoonEnd = 14 * 60,     
      minWorkMinutes = 6 * 60,
      standardMinutesPerDay = 8 * 60
    } = this.data;

    const NOON_START = configNoonStart;
    const NOON_END = configNoonEnd;
    const HALF_DAY_STANDARD = 4 * 60;  
    const nineOClockMinutes = 9 * 60;

    let totalAfterRestMinutes = 0;
    let totalStandardMinutes = 0;
    let validDays = 0;
    let dailyWorkTimeList = [];
    let sumDetail = '';
    let workdayValidDays = 0;
    let over830Days = 0;
    let legalWeekendDays = 0;

    workDays.forEach((day) => {
      // 1. 基础信息提取（不变）
      const dateMatch = day.label.match(/\d{4}\/\d{2}\/\d{2}/);
      const hasDate = !!dateMatch;
      const dateStr = hasDate ? dateMatch[0].replace(/\//g, '-') : '';
      const dateType = hasDate ? this.getDateType(dateStr) : 'unknown';
      const isWorkday = dateType === 'normal_workday' || dateType === 'makeup_workday';
      // 日期临界：2026-01-20 及之后用 08:30/17:30/20:30，此前用 9:00-18:00/20:00（与 search 一致）
      const isAfterNewRules = hasDate && this.isDateAfterNewRules(dateStr);
      const STANDARD_END_MINUTES = isAfterNewRules ? 17 * 60 + 30 : 18 * 60; // 17:30 vs 18:00
      const morningThresholdMinutes = isAfterNewRules ? 9 * 60 + 10 : 9 * 60 + 40; // 9:10 vs 9:40
      const OVER_TIME_MINUTES = isAfterNewRules ? 20 * 60 : 20 * 60 + 30; // 2026-01-20 后 20:00，此前 20:30

      // 2. 无效记录判定（不变）
      const hasMissingCheckin = !day.startTime || day.startTime === '无打卡时间' || !day.endTime || day.endTime === '无打卡时间';
      const startMinutes = this.timeToMinutes(day.startTime);
      let endMinutes = this.timeToMinutes(day.endTime);
      const isTimeSame = startMinutes === endMinutes && !hasMissingCheckin;
      const isInvalidRecord = hasMissingCheckin || isTimeSame;

      if (isInvalidRecord) {
        const invalidReason = hasMissingCheckin ? '上班/下班任一无打卡时间' : '上班与下班打卡时间相同';
        const detailItem = {
          date: day.label,
          type: '无效打卡记录',
          typeLabel: '无效打卡记录',
          remark: '备注：该天工时不计入标准工时统计、不计入工时差值计算'
        };
        dailyWorkTimeList.push(detailItem);
        return;
      }

    // ---------------------- 规则1：下午请假逻辑（仅工作日） ----------------------
    // 标准下班由日期决定：2026-01-20 及之后 17:30，此前 18:00
    let afternoonLeaveHours = 0; // 下午请假扣减的小时数（仅用于标准工时扣减）
    let roundedEndMinutes = endMinutes; // 取整后的下班分钟数（仅用于标准工时判定）
    let isAfternoonLeave = false;
    let isNoonRangeEnd = false; // 下班在12:00-14:00午休内 → 标准工时半天4小时
    if (isWorkday && endMinutes < STANDARD_END_MINUTES) {
      isAfternoonLeave = true;
      if (endMinutes >= configNoonStart && endMinutes < configNoonEnd) {
        roundedEndMinutes = configNoonStart; // 12:00，仅用于标准工时判定
        isNoonRangeEnd = true;
      } else {
        const endHour = Math.floor(endMinutes / 60);
        roundedEndMinutes = endHour * 60;
        if (isAfterNewRules) {
          // 8:30 规则：按实际下班时间与 17:30 的差取整，至少 1 小时（16:30→1h）
          afternoonLeaveHours = Math.max(1, Math.ceil((STANDARD_END_MINUTES - endMinutes) / 60));
        } else {
          afternoonLeaveHours = 18 - endHour; // 9:00 规则：与 search 一致
        }
        afternoonLeaveHours = Math.min(Math.max(0, afternoonLeaveHours), 8);
      }
    }

      // ---------------------- 规则2：12-14点上班 → 半天请假（不变） ----------------------
      let isHalfDayLeave = false;
      let actualStartMinutes = startMinutes;
      let dayStandardMinutes = standardMinutesPerDay; // 初始8小时
      
      // 周末/节假日标准工时为0（加班都是额外的）
      if (!isWorkday) {
        dayStandardMinutes = 0;
      }
      
      if (isWorkday && (startMinutes >= NOON_START) && (startMinutes <= NOON_END)) {
        isHalfDayLeave = true;
        dayStandardMinutes = HALF_DAY_STANDARD; // 半天4小时
        actualStartMinutes = NOON_END; 
      }

      // ---------------------- 规则3：上午/下午请假 → 标准工时与备注 ----------------------
      let leaveReason = '';
      let morningLeaveHours = 0; // 上午请假扣减的小时数
      let afternoonRoundedStartMinutes = null; // 下午到岗时取整后的起算时间
      let afternoonLeaveFromRoundHours = 0;   // 下午到岗时取整起算相对14:00的请假小时数
      if (isHalfDayLeave) {
        leaveReason = '半天请假';
        // 半天请假（上午）且下午提前打卡：扣下午请假、补备注
        if (isWorkday && afternoonLeaveHours > 0) {
          dayStandardMinutes -= afternoonLeaveHours * 60;
          dayStandardMinutes = Math.max(0, dayStandardMinutes);
          leaveReason = `上午半天请假,下午请假${afternoonLeaveHours}小时`;
        }
      } else if (isWorkday && isNoonRangeEnd) {
        // 工作日、下班在12:00-14:00内：记为12:00下班，标准工时半天4小时
        dayStandardMinutes = HALF_DAY_STANDARD; // 4小时
        leaveReason = '下午请假（半天）';
      } else {
        // 上午请假 或 下午到岗（可与下午提前下班同时存在）
        if (isWorkday && (startMinutes > morningThresholdMinutes)) {
          if (startMinutes > NOON_END) {
            // 下午到岗（>14:00）：上午半天 4h；取整到下一整点 14:22→15:00 扣 1h；提前下班再扣 afternoonLeaveHours
            morningLeaveHours = 4;
            afternoonRoundedStartMinutes = Math.ceil(startMinutes / 60) * 60;
            afternoonLeaveFromRoundHours = (afternoonRoundedStartMinutes - NOON_END) / 60;
            dayStandardMinutes -= morningLeaveHours * 60;
            dayStandardMinutes -= afternoonLeaveFromRoundHours * 60;
            leaveReason = afternoonLeaveFromRoundHours > 0
              ? `上午半天请假,扣4小时；下午有请假,扣${afternoonLeaveFromRoundHours}小时`
              : '上午半天请假,扣4小时';
          } else {
            // 上午请假（9:10/9:40 后且 ≤14:00）：区分 8:30 规则 / 9:00 规则
            if (isAfterNewRules) {
              // 8:30 规则：按与 8:30 的分钟差取整，至少 1 小时（9:30→1h，10:30→2h）
              const standardStartMinutes = 8 * 60 + 30;
              morningLeaveHours = Math.max(1, Math.ceil((startMinutes - standardStartMinutes) / 60));
            } else {
              // 9:00 规则：按整点算，至少 1 小时
              const startHour = Math.ceil(startMinutes / 60);
              morningLeaveHours = Math.max(1, startHour - 9);
            }
            morningLeaveHours = Math.min(morningLeaveHours, 8);
            dayStandardMinutes -= morningLeaveHours * 60;
            leaveReason = `上午有请假,扣${morningLeaveHours}小时`;
          }
        }
        if (isWorkday && (afternoonLeaveHours > 0)) {
          dayStandardMinutes -= afternoonLeaveHours * 60;
          leaveReason = afternoonRoundedStartMinutes != null
            ? `上午半天请假,扣4小时；下午${afternoonLeaveFromRoundHours}+${afternoonLeaveHours}小时请假`
            : (leaveReason ? `${leaveReason}；下午有请假,扣${afternoonLeaveHours}小时` : `下午有请假,扣${afternoonLeaveHours}小时`);
        }
        dayStandardMinutes = Math.max(0, dayStandardMinutes);
      }

      // ---------------------- 剩余逻辑保持不变 ----------------------
      validDays++;
      if (isWorkday) workdayValidDays++;
      if (dateType === 'weekend' || dateType === 'legal_holiday') {
        legalWeekendDays++;
      }

      // 处理工时起算点：半天请假从14:00起算；下午到岗用取整后的起算时间；其余按打卡时间
      let correctedStartMinutes = afternoonRoundedStartMinutes != null
        ? afternoonRoundedStartMinutes
        : (isHalfDayLeave ? actualStartMinutes : startMinutes);

      // 原始工时 = 下班打卡时间 - 起算点（按打卡时间计算）
      const rawWorkMinutes = endMinutes - correctedStartMinutes;

      // 加班扣除（不变）
      let overTimeDeductMinutes = 0;
      if (endMinutes >= OVER_TIME_MINUTES) {
        over830Days++;
        overTimeDeductMinutes = 30;
      }

      // 午休扣除（不变）
      let restMinutes = 0;
      let restRemark = '';
      if (!isHalfDayLeave) {
        restMinutes = this.getRestMinutes(
          dateType,
          new Date(dateStr).getTime(),
          correctedStartMinutes,
          endMinutes,
          rawWorkMinutes
        );
        // restRemark = isWorkday 
        // ? (rawWorkMinutes >= minWorkMinutes
        //   ? (this.isTimeRangeOverlap(correctedStartMinutes, endMinutes, configNoonStart, configNoonEnd) 
        //     ? '（打卡时段与12:00-14:00重叠，扣除午休）' 
        //     : '（打卡时段与12:00-14:00无重叠，不扣午休）') 
        //   : '（工作日原始工时不足6小时，豁免午休扣除）')
        // : (this.isTimeRangeOverlap(correctedStartMinutes, endMinutes, configNoonStart, configNoonEnd) 
        //   ? '（周末/节假日打卡时段与12:00-14:00重叠，扣除1小时午休）' 
        //   : '（周末/节假日打卡时段与12:00-14:00无重叠，不扣午休）');
      } else {
        restRemark = '（半天请假，午休不扣）';
      }

      // 实际工时 = 原始工时 - 午休扣除 - 当日加班扣除（不变）
      const actualMinutes = rawWorkMinutes - restMinutes - overTimeDeductMinutes;

      let typeDesc = '';
      let detailRemark = '';

      // 不再显示「记为」备注，按打卡时间展示
      let startRemark = '';
      let endRemark = '';

      // 类型后的备注：半天请假（上午）/（下午），或 (上午请假X小时)/(下午请假X小时)
      let leaveRemark = '';
      if (isWorkday) {
        if (isHalfDayLeave) {
          leaveRemark = afternoonLeaveHours > 0
            ? `上午半天请假,下午请假${afternoonLeaveHours}小时`
            : '半天请假（上午）';
        } else if (leaveReason === '下午请假（半天）') {
          leaveRemark = '半天请假（下午）';
        } else if (afternoonRoundedStartMinutes != null) {
          leaveRemark = afternoonLeaveHours > 0
            ? `上午半天请假，下午${afternoonLeaveFromRoundHours}+${afternoonLeaveHours}小时请假`
            : `上午半天请假,下午请假${afternoonLeaveFromRoundHours}小时`;
        } else if (morningLeaveHours > 0 && afternoonLeaveHours > 0) {
          leaveRemark = `上午请假${morningLeaveHours}小时，下午请假${afternoonLeaveHours}小时`;
        } else if (morningLeaveHours > 0) {
          leaveRemark = `上午请假${morningLeaveHours}小时`;
        } else if (afternoonLeaveHours > 0) {
          leaveRemark = `下午请假${afternoonLeaveHours}小时`;
        }
      }

      // 类型：工作日 后面的备注用新格式（半天请假（上午）/（下午）、(上午/下午请假X小时)）
      const typeLabel = isWorkday ? (leaveRemark ? '工作日' : '正常工作日') : (dateType === 'legal_holiday' ? '法定节假日' : '周末');
      const typeSuffix = leaveRemark; // 半天请假（上午）/半天请假（下午）/(上午请假X小时)/(下午请假X小时)
      const typeFull = isWorkday ? (leaveRemark ? `工作日（${leaveRemark}）` : '正常工作日') : typeLabel;

      detailRemark = leaveReason 
        ? `备注：${leaveReason}；标准工时${this.formatMinutesToHourMinute(dayStandardMinutes)}；有效记录，计入标准工时和差值计算` 
        : '备注：有效记录，计入标准工时和差值计算';

      // 明细项（新增：标准工时类型标记）
      const detailItem = {
        date: day.label,
        type: typeFull,
        typeLabel: isWorkday ? '工作日' : typeLabel,
        typeSuffix,
        startTime: `${day.startTime} ${startRemark}`,
        endTime: `${day.endTime} ${endRemark}`,
        rawWorkTime: this.formatMinutesToHourMinute(rawWorkMinutes),
        over830Tip: endMinutes >= OVER_TIME_MINUTES
          ? (isAfterNewRules ? '（下班≥20:00，-0.5小时）' : '（下班≥20:30，-0.5小时）')
          : (isAfterNewRules ? '（下班＜20:00，不扣）' : '（下班＜20:30，不扣）'),
        isDel30: endMinutes >= OVER_TIME_MINUTES,
        restTime: `${this.formatMinutesToHourNoZero(restMinutes)} ${restRemark}`,
        actualTime: this.formatMinutesToHourMinute(actualMinutes),
        standardTime: this.formatMinutesToHourNoZero(dayStandardMinutes),
        // 新增：标准工时类型（用于样式判断）
        standardTimeType: (dayStandardMinutes !== 0 && dayStandardMinutes !== 480) ? 'special' : 'normal',
        diffMinutes: actualMinutes - dayStandardMinutes,
        diffDesc: actualMinutes - dayStandardMinutes === 0 ? '差值为0' : 
                  actualMinutes - dayStandardMinutes > 0 ? `+${this.formatMinutesToHourMinute(actualMinutes - dayStandardMinutes)}` : 
                  `-${this.formatMinutesToHourMinute(Math.abs(actualMinutes - dayStandardMinutes))}`,
        diffType: actualMinutes - dayStandardMinutes === 0 ? 'equal' : 
                  actualMinutes - dayStandardMinutes > 0 ? 'surplus' : 'deficit',
        remark: detailRemark
      };
      dailyWorkTimeList.push(detailItem);

      // 累计总工时（不变）
      totalAfterRestMinutes += actualMinutes;
      totalStandardMinutes += dayStandardMinutes;
    });

    // 汇总计算（不变）
    const deductMinutes = 0; 
    const totalFinalMinutes = totalAfterRestMinutes; 
    const totalDiffMinutes = totalFinalMinutes - totalStandardMinutes;
    let totalDiffType = 'equal';
    let totalDiffText = '';

    let totalDiffSurplusHours = '';
    let totalDiffSurplusMinutes = '';
    if (totalDiffMinutes > 0) {
      totalDiffType = 'surplus';
      const h = Math.floor(totalDiffMinutes / 60);
      const m = totalDiffMinutes % 60;
      totalDiffText = `超出${this.formatMinutesToHourMinute(totalDiffMinutes)}`;
      totalDiffSurplusHours = `超出${h}小时`;
      totalDiffSurplusMinutes = m > 0 ? `${m}分钟` : '';
    } else if (totalDiffMinutes < 0) {
      totalDiffType = 'deficit';
      totalDiffText = `不足${this.formatMinutesToHourMinute(Math.abs(totalDiffMinutes))}`;
    } else {
      totalDiffText = '刚好达标';
    }

    const totalHours = Math.floor(totalFinalMinutes / 60);
    const totalMinutes = totalFinalMinutes % 60;

    // 根据差值类型设置颜色（与每日明细一致）
    let diffColor = '#999'; // 默认灰色
    if (totalDiffType === 'surplus') {
      diffColor = '#07c160'; // 绿色（超出）
    } else if (totalDiffType === 'deficit') {
      diffColor = '#ff4757'; // 红色（不足）
    }

    sumDetail = `【总工时汇总】
      有效记录天数：${validDays}天
      工作日有效天数：${workdayValidDays}天
      法定/周末打卡天数：${legalWeekendDays}天
      加班天数：${over830Days}天(每日扣0.5小时，累计扣${this.formatMinutesToDecimalHour(over830Days * 30)})
      总标准工时：${this.formatMinutesToHourNoZero(totalStandardMinutes)}
      扣午休+每日加班扣除后总工时：${this.formatMinutesToHourMinute(totalAfterRestMinutes)}
      最终总工时：${totalHours}小时${totalMinutes}分钟
      与标准工时对比：<span style="color:${diffColor};font-weight:bold;">${totalDiffText}</span>`;
    
    sumDetail = sumDetail.replace(/\n/g, '<br/>');

    this.setData({
      validDays,
      workdayValidDays,
      legalWeekendDays,
      over830Days,
      deductMinutes,
      deductTimeStr: over830Days * 0.5 +'小时',
      totalStandardTime: this.formatMinutesToHourNoZero(totalStandardMinutes),
      totalTotalMinutes: totalFinalMinutes,
      totalHours,
      totalMinutes,
      dailyWorkTimeList,
      sumDetail,
      totalDiffMinutes,
      totalDiffType,
      totalDiffText,
      totalDiffSurplusHours,
      totalDiffSurplusMinutes
    });
    // 计算完成后保存到本地，下次进入可直接用
    this.saveWorkDaysCache();
  } catch (e) {
    console.error('计算总工时异常：', e);
    wx.showToast({
      title: '计算失败，请检查数据',
      icon: 'none'
    });
  }
},
  //主页导出
  exportDetail(){
    if (this.data.dailyWorkTimeList.length === 0) {
      wx.showToast({
        title: '暂无明细数据，请先计算',
        icon: 'none'
      });
      return;
    }
    this.exportDetailToExcel()
  }, 
  // 查看明细弹窗
  showDetailModal() {
    if (this.data.dailyWorkTimeList.length === 0) {
      wx.showToast({
        title: '暂无明细数据，请先计算',
        icon: 'none'
      });
      return;
    }
    this.setData({
      isDetailModalShow: true
    });
  },

  // 关闭明细弹窗
  hideDetailModal() {
    this.setData({
      isDetailModalShow: false
    });
  },

  // 清空数据
  clearAll() {
    wx.removeStorageSync('work_time_830_cache'); // 清除本地缓存
    const recentWorkdays = this.getRecentWorkdays(5); // 重置为最近5个工作日
    this.setData({
      workDays: recentWorkdays,
    });
    this.initData();
    wx.showToast({
      title: '已清空数据',
      icon: 'success'
    });
  },

  // 清空前二次确认
  confirmClear() {
    wx.showModal({
      title: '确认清空',
      content: '确认要清空所有记录吗？此操作无法撤销。',
      confirmText: '清空',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          this.clearAll();
        }
      }
    });
  },

  // 新增工具函数：获取指定日期的下一个工作日
  getNextWorkday(targetDate) {
    const nextDate = new Date(targetDate);
    // 先往后推1天
    nextDate.setDate(nextDate.getDate() + 1);

    // 检查日期是否为工作日（复用原有判断逻辑）
    const isWorkday = (date) => {
      const dateStr = `${date.getFullYear()}-${this.padZero(date.getMonth() + 1)}-${this.padZero(date.getDate())}`;
      const dayOfWeek = date.getDay();
      // 补班日算工作日
      if (this.data.makeupWorkDays.includes(dateStr)) return true;
      // 法定节假日不算
      if (this.data.legalHolidays.includes(dateStr)) return false;
      // 周末（周六/周日）不算
      return dayOfWeek !== 0 && dayOfWeek !== 6;
    };

    // 循环找下一个工作日
    while (!isWorkday(nextDate)) {
      nextDate.setDate(nextDate.getDate() + 1);
    }
    return nextDate;
  },

  // 新增工具函数：从label中提取日期（兼容 YYYY/MM/DD 格式）
  extractDateFromLabel(label) {
    if (!label) return null;
    const dateMatch = label.match(/\d{4}\/\d{2}\/\d{2}/);
    if (!dateMatch) return null;
    // 转为 Date 对象
    const [year, month, day] = dateMatch[0].split('/').map(Number);
    return new Date(year, month - 1, day); // 月份从0开始，需减1
  },
  // 点击「添加工时行」时弹出选择：下个工作日 / 下个休息日
  onAddDayChoice() {
    wx.showActionSheet({
      itemList: ['下个工作日', '下个休息日'],
      success: (res) => {
        if (res.tapIndex === 0) this.addWorkDay();
        else if (res.tapIndex === 1) this.addRestDay();
      }
    });
  },

  // 格式化日期标签（日期\n星期几）
  formatDateLabel(date) {
    const year = date.getFullYear();
    const month = this.padZero(date.getMonth() + 1);
    const day = this.padZero(date.getDate());
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return `${year}/${month}/${day}\n${weekdays[date.getDay()]}`;
  },

  // 2. 添加工时行：下个工作日 → 弹出上下班时间选择弹窗
  addWorkDay() {
    try {
      const { workDays } = this.data;
      let lastDate = new Date();
      if (workDays.length > 0) {
        const extractedDate = this.extractDateFromLabel(workDays[0].label);
        if (extractedDate && !isNaN(extractedDate.getTime())) lastDate = extractedDate;
      }
      const nextWorkday = this.getNextWorkday(lastDate);
      const label = this.formatDateLabel(nextWorkday);
      this.setData({
        showAddTimeModal: true,
        addModalDateLabel: label,
        addModalStartTime: '',
        addModalEndTime: '',
        addModalEndFocus: false,
        addModalStartFocus: false
      }, () => {
        setTimeout(() => this.setData({ addModalStartFocus: true }), 80);
      });
    } catch (e) {
      console.error('添加工时行异常：', e);
      wx.showToast({ title: '添加失败，请重试', icon: 'none' });
    }
  },

  // 添加下个休息日 → 弹出上下班时间选择弹窗
  addRestDay() {
    try {
      const { workDays } = this.data;
      let lastDate = new Date();
      if (workDays.length > 0) {
        const extractedDate = this.extractDateFromLabel(workDays[0].label);
        if (extractedDate && !isNaN(extractedDate.getTime())) lastDate = extractedDate;
      }
      const nextRest = this.getNextRestDay(lastDate);
      const label = this.formatDateLabel(nextRest);
      this.setData({
        showAddTimeModal: true,
        addModalDateLabel: label,
        addModalStartTime: '',
        addModalEndTime: '',
        addModalEndFocus: false,
        addModalStartFocus: false
      }, () => {
        setTimeout(() => this.setData({ addModalStartFocus: true }), 80);
      });
    } catch (e) {
      console.error('添加休息日异常：', e);
      wx.showToast({ title: '添加失败，请重试', icon: 'none' });
    }
  },

  // 校验 4 位数字是否为合法时间（时 00-23，分 00-59），合法则返回 HH:mm，否则返回 ''
  normalizeTimeInput(val) {
    if (!val || typeof val !== 'string') return '';
    const digits = val.replace(/\D/g, '');
    if (digits.length !== 4) return '';
    const h = parseInt(digits.slice(0, 2), 10);
    const m = parseInt(digits.slice(2, 4), 10);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    return '';
  },
  // 上班输入框获焦时不再改 addModalStartFocus，否则会触发失焦、键盘闪退；仅在关闭弹窗时重置
  onAddModalStartFocus() {},
  // 新增工时行弹窗：上班输入，仅 4 位数字；合法则保留并跳到下班框，非法则清空
  onAddModalStartInput(e) {
    const raw = (e.detail.value || '').replace(/\D/g, '');
    if (raw.length < 4) {
      this.setData({ addModalStartTime: raw });
      return;
    }
    const formatted = this.normalizeTimeInput(raw);
    if (formatted) {
      this.setData({ addModalStartTime: raw }, () => {
        this.setData({ addModalEndFocus: true });
      });
    } else {
      this.setData({ addModalStartTime: '' });
      wx.showToast({ title: '时间无效', icon: 'none' });
    }
  },
  // 下班输入框获焦时不再改 addModalEndFocus，否则会触发失焦、键盘闪退
  // 新增工时行弹窗：下班输入，仅 4 位数字；合法则保留，非法则清空
  onAddModalEndInput(e) {
    const raw = (e.detail.value || '').replace(/\D/g, '');
    if (raw.length < 4) {
      this.setData({ addModalEndTime: raw });
      return;
    }
    const formatted = this.normalizeTimeInput(raw);
    if (formatted) {
      this.setData({ addModalEndTime: raw });
      wx.hideKeyboard();
    } else {
      this.setData({ addModalEndTime: '' });
      wx.showToast({ title: '时间无效', icon: 'none' });
    }
  },
  // HH:mm 转分钟数，用于比较
  timeToMinutes(t) {
    if (!t || !/^\d{2}:\d{2}$/.test(t)) return -1;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  },
  // 新增工时行弹窗：确定 → 规范时间、校验后添加
  onAddTimeModalConfirm() {
    const { addModalDateLabel, addModalStartTime, addModalEndTime, workDays } = this.data;
    const start = this.normalizeTimeInput(addModalStartTime);
    const end = this.normalizeTimeInput(addModalEndTime);
    if (!start || !end) {
      wx.showToast({ title: '请填写正确的上下班时间（4位数字如 0830、1745）', icon: 'none' });
      return;
    }
    const startMin = this.timeToMinutes(start);
    const endMin = this.timeToMinutes(end);
    if (endMin < startMin) {
      wx.showToast({ title: '下班时间不能早于上班时间', icon: 'none' });
      return;
    }
    const newRow = {
      label: addModalDateLabel,
      startTime: start,
      endTime: end
    };
    this.setData({
      showAddTimeModal: false,
      addModalEndFocus: false,
      addModalStartFocus: false,
      workDays: [newRow, ...workDays]
    }, () => this.calculateTotal());
    wx.showToast({ title: '已添加', icon: 'none', duration: 1000 });
  },
  // 新增工时行弹窗：取消
  onAddTimeModalCancel() {
    this.setData({ showAddTimeModal: false, addModalEndFocus: false, addModalStartFocus: false });
  },

  // 获取下一个休息日（周末或法定节假日；补班日不算休息）
  getNextRestDay(targetDate) {
    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);
    const isRestDay = (date) => {
      const dateStr = `${date.getFullYear()}-${this.padZero(date.getMonth() + 1)}-${this.padZero(date.getDate())}`;
      const dayOfWeek = date.getDay();
      if (this.data.makeupWorkDays.includes(dateStr)) return false;
      if (this.data.legalHolidays.includes(dateStr)) return true;
      return dayOfWeek === 0 || dayOfWeek === 6;
    };
    while (!isRestDay(nextDate)) nextDate.setDate(nextDate.getDate() + 1);
    return nextDate;
  },

  // 3. 辅助函数：从label提取日期（复用）
  extractDateFromLabel(label) {
    if (!label) return null;
    const dateMatch = label.match(/\d{4}\/\d{2}\/\d{2}/);
    if (!dateMatch) return null;
    const [year, month, day] = dateMatch[0].split('/').map(Number);
    return new Date(year, month - 1, day);
  },

  // 4. 辅助函数：获取下一个工作日（复用）
  getNextWorkday(targetDate) {
    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    const isWorkday = (date) => {
      const dateStr = `${date.getFullYear()}-${this.padZero(date.getMonth() + 1)}-${this.padZero(date.getDate())}`;
      const dayOfWeek = date.getDay();
      if (this.data.makeupWorkDays.includes(dateStr)) return true;
      if (this.data.legalHolidays.includes(dateStr)) return false;
      return dayOfWeek !== 0 && dayOfWeek !== 6;
    };

    while (!isWorkday(nextDate)) {
      nextDate.setDate(nextDate.getDate() + 1);
    }
    return nextDate;
  },

  // 5. 补零函数（复用）
  padZero(num) {
    return num < 10 ? `0${num}` : num;
  },

  // ===================== 新增：明细导出Excel功能 =====================
  async exportDetailToExcel() {
    const { dailyWorkTimeList, sumDetail, importUserName } = this.data;
  
    if (dailyWorkTimeList.length === 0) {
      wx.showToast({ title: '暂无明细数据可导出', icon: 'none' });
      return;
    }
  
    const userName = importUserName || '未知';
    wx.showLoading({ title: '导出中...' });
  
    try {
      // ---------------------- 1. 提取时间范围（逻辑不变） ----------------------
      let timeRange = '未知时间';
      const dateList = [];
      
      dailyWorkTimeList.forEach(item => {
        const dateMatch = item.date.match(/\d{4}\/\d{2}\/\d{2}/);
        if (dateMatch) {
          const rawDate = dateMatch[0].trim();
          const formattedDate = rawDate.replace(/\//g, '');
          dateList.push({
            raw: rawDate,
            formatted: formattedDate,
            timestamp: new Date(rawDate).getTime()
          });
        }
      });
  
      if (dateList.length > 0) {
        dateList.sort((a, b) => a.timestamp - b.timestamp);
        const firstDate = dateList[0].formatted;
        const lastDate = dateList[dateList.length - 1].formatted;
        timeRange = `${firstDate}-${lastDate}`;
      }
  
      // ---------------------- 2. 初始化Excel表头 ----------------------
      const excelData = [
        [`${userName} - ${timeRange} - 工时明细导出`, '', '', '', '', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', '', '', '', '', ''],
        ['日期', '星期', '打卡类型', '上班时间', '下班时间', '原始工时', '午休扣除', '加班扣除', '实际工时', '标准工时', '差值', '备注'],
      ];
  
      // 存储差值类型、加班扣除颜色
      const diffTypeMap = new Map();
      const overtimeDeductColorMap = new Map(); // 加班扣除列：红色标记
  
      // ---------------------- 3. 遍历对象数组填充数据 ----------------------
      dailyWorkTimeList.forEach((item, rowIdx) => {
        // 解析日期+星期：兼容 "YYYY/MM/DD\n周X"（新增工时行）与 "YYYY/MM/DD 星期X"（导入等）
        const dateWeekMatch = item.date.match(/(\d{4}\/\d{2}\/\d{2})\s*(?:周|星期)([一二三四五六日])/);
        const date = dateWeekMatch ? dateWeekMatch[1] : '无';
        const week = dateWeekMatch ? `星期${dateWeekMatch[2]}` : '无';
        const type = item.type || '无';
  
        // 核心修改2：提取上下班纯时间，去掉所有备注（如“无需修正”“半天请假”等）
        // 正则匹配：只保留 00:00 格式的纯时间
        const startTimeMatch = item.startTime ? item.startTime.match(/\d{2}:\d{2}/) :'';
        const startTime = startTimeMatch ? startTimeMatch[0] : '无'; // 仅保留纯时间
        
        const endTimeMatch = item.endTime ? item.endTime.match(/\d{2}:\d{2}/):'';
        const endTime = endTimeMatch ? endTimeMatch[0] : '无'; // 仅保留纯时间
  
        // 其他字段
        const rawWorkTime = item.rawWorkTime || '无';
        const restTime = item.restTime? (item.restTime.replace(/\（.*\）/g, '') || '无'):''; // 清理午休扣除的备注
        // 加班扣除：≥20:30 显示红色0.5小时，否则黑色0
        const overtimeDeduct = item.isDel30 ? '0.5小时' : '0';
        if (item.isDel30) {
          overtimeDeductColorMap.set(`${rowIdx + 4}-8`, 'red'); // 第8列（加班扣除）
        }
        const actualTime = item.actualTime || '无';
        const standardTime = item.standardTime || '无';
        const diff = item.diffDesc || '无';
        const remark = item.remark || '无';
  
        // 记录差值类型
        let diffType = 'default';
        if (item.diffType === 'surplus') {
          diffType = 'positive';
        } else if (item.diffType === 'deficit') {
          diffType = 'negative';
        }
        diffTypeMap.set(`${rowIdx + 4}-11`, diffType); // 差值列改为第11列
  
        excelData.push([
          date, week, type, startTime, endTime,
          rawWorkTime, restTime, overtimeDeduct, actualTime,
          standardTime, diff, remark
        ]);
      });
  
      // ---------------------- 4. 汇总信息 ----------------------
      excelData.push(['', '', '', '', '', '', '', '', '', '', '', '']);
      excelData.push([`${userName} - ${timeRange} - 汇总信息`, '', '', '', '', '', '', '', '', '', '', '']);
      if (sumDetail) {
        // 第一步：替换HTML换行+清理标签
        let cleanSumDetail = sumDetail
          .replace(/<br\/?>/gi, '\n')       // 匹配<br/>、<br>、<BR/>等所有HTML换行
          .replace(/<[^>]+>/g, '')          // 移除所有HTML标签
          .replace(/&nbsp;/g, ' ')          // 还原空格
          .replace(/\r\n|\r/g, '\n')        // 兼容Windows换行符（\r\n）和Mac换行符（\r）
          .replace(/\n+/g, '\n')            // 合并多个连续换行，避免空行
          .trim();                          // 移除首尾无用的换行/空格
      
        // 第二步：按\n拆分，生成多行Excel行
        cleanSumDetail.split('\n').forEach(line => {
          const cleanLine = line.trim();
          if (cleanLine) { // 跳过空行
            excelData.push(['', '', '', '', '', '', '', '', '', '', '', cleanLine]);
          }
        });
      }
      // ---------------------- 5. 生成Excel（样式完全不变） ----------------------
      const workbook = await XlsxPopulate.fromBlankAsync();
      const sheet = workbook.sheet(0);
      sheet.name(`${userName}_${timeRange}_工时明细`);
  
      // 填充数据+样式
      excelData.forEach((row, rowIndex) => {
        row.forEach((cellValue, colIndex) => {
          const cell = sheet.cell(rowIndex + 1, colIndex + 1);
          cell.value(cellValue || '');
  
          const cellKey = `${rowIndex + 1}-${colIndex + 1}`;
          // 加班扣除列（第8列）：≥20:30 红色0.5小时，否则默认黑色0
          if (overtimeDeductColorMap.has(cellKey)) {
            cell.style('fontColor', 'FF0000'); // 红色
          }
          // 实际工时列（第9列）：蓝色 #409EFF
          if (colIndex === 8) {
            cell.style('fontColor', '409EFF');
          }
          // 差值列（第11列）：绿/红/黑
          if (diffTypeMap.has(cellKey)) {
            const type = diffTypeMap.get(cellKey);
            let fontColor = 'FF000000'; // 默认黑色
            if (type === 'positive') {
              fontColor = '69BD8B'; // 绿色（超出）
            } else if (type === 'negative') {
              fontColor = 'FFF56C6C'; // 红色（不足）
            }
            cell.style('fontColor', fontColor);
          }
        });
      });
  
      // 列宽
      const wscols = [
        {wch: 12}, {wch: 8}, {wch: 15}, {wch: 12}, {wch: 12},
        {wch: 15}, {wch: 11}, {wch: 10}, {wch: 12}, {wch: 12}, {wch: 20}, {wch: 30}
      ];
      wscols.forEach((colConfig, colIndex) => {
        sheet.column(colIndex + 1).width(colConfig.wch);
      });
  
      // ---------------------- 6. 写入+打开文件（逻辑不变） ----------------------
      const wbout = await workbook.outputAsync({ 
        type: 'base64',
        bookType: 'xlsx'
      });
  
      const timestamp = formatTimeExport(new Date());
      const filePath = `${wx.env.USER_DATA_PATH}/${userName}_工时明细_${timeRange}_${timestamp}.xlsx`;
      const fs = wx.getFileSystemManager();
  
      fs.writeFile({
        filePath,
        data: wbout,
        encoding: 'base64',
        success: () => {
          wx.hideLoading();
          wx.openDocument({
            filePath,
            fileType: 'xlsx',
            showMenu: true,
            success: () => wx.showToast({ title: '导出成功', icon: 'success' }),
            fail: (err) => {
              wx.showToast({ title: '打开失败，请重试', icon: 'none' });
              console.error('打开Excel错误：', err);
            }
          });
        },
        fail: (err) => {
          wx.hideLoading();
          wx.showToast({ title: '导出失败，请重试', icon: 'none' });
          console.error('写入Excel错误：', err);
        }
      });
  
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '导出异常', icon: 'none' });
      console.error('Excel导出异常：', err);
    }
  },
// 排序
sortDetail(){
  this.setData({
    dailyWorkTimeList:this.data.dailyWorkTimeList.reverse()
  })
},
/**
   * 用户点击右上角分享
   */
onShareAppMessage() {

}
});