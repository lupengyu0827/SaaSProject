Component({
  data: {
    selected: 0,
    tabs: [
      { pagePath: '/pages/index/index', iconPath: '/static/tabbar/home.png', selectedIconPath: '/static/tabbar/home-active.png' },
      { pagePath: '/pages/category/index', iconPath: '/static/tabbar/category.png', selectedIconPath: '/static/tabbar/category-active.png' },
      { pagePath: '/pages/cart/index', iconPath: '/static/tabbar/cart.png', selectedIconPath: '/static/tabbar/cart-active.png' },
      { pagePath: '/pages/profile/index', iconPath: '/static/tabbar/profile.png', selectedIconPath: '/static/tabbar/profile-active.png' }
    ]
  },
  lifetimes: {
    attached() { this.syncSelected() }
  },
  pageLifetimes: {
    show() { this.syncSelected() }
  },
  methods: {
    syncSelected() {
      const pages = getCurrentPages()
      const route = pages.length ? '/' + pages[pages.length - 1].route : ''
      const index = this.data.tabs.findIndex(item => item.pagePath === route)
      if (index >= 0 && index !== this.data.selected) this.setData({ selected: index })
    },
    switchTab(e) {
      const index = e.currentTarget.dataset.index
      this.syncSelected()
      if (index === this.data.selected) return
      wx.switchTab({ url: this.data.tabs[index].pagePath })
    }
  }
})
