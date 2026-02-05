const BASE_URL = ''; // 统一 API 地址

// 通用请求方法
const request = (options) => {
  return new Promise((resolve, reject) => {
    wx.request({
      url: BASE_URL + options.url, // 拼接完整地址
      method: options.method || 'GET',
      data: options.data || {},
      header: {
        'Content-Type': 'application/json',
        // 'Authorization': wx.getStorageSync('token') || '', // 如有登录鉴权需求
        ...options.header // 可拓展传入自定义 header
      },
      success: (res) => {
        if (res.statusCode === 200) {
          resolve(res.data); // 可按需判断业务状态码
        } else {
          wx.showToast({
            title: res.errMsg || '请求出错',
            icon: 'none'
          });
          reject(res);
        }
      },
      fail: (err) => {
        wx.showToast({
          title: '网络请求失败',
          icon: 'none'
        });
        reject(err);
      }
    });
  });
};

// 快捷方法封装
const get = (url, data = {}, header = {}) => {
  return request({ url, method: 'GET', data, header });
};

const post = (url, data = {}, header = {}) => {
  return request({ url, method: 'POST', data, header });
};

module.exports = {
  get,
  post
};