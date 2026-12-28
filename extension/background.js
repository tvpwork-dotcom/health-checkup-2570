// กดไอคอนส่วนขยาย = เปิดหน้า HEALTH CHECKUP ของ Doctor Assist
chrome.action.onClicked.addListener(function () {
  chrome.tabs.create({ url: 'https://doctor-assist.moph.go.th/dashboard/health-check' });
});
