---
title: LazySysAdmin靶场
cover: /images/covers/095145PXa9l.jpg
date: 2025-10-17 13:21:17
tags:
   渗透测试
categories:
   渗透靶场
---

#  LazySysAdmin: 1

靶场下载地址：http://www.vulnhub.com/entry/lazysysadmin-1,205/

# 一、信息收集

使用nmap 192.168.103.0/24寻找靶机地址和相关信息

![image-20251016202317908](LazySysAdmin靶场/image-20251016202317908.png)

发现有以上端口打开，先查看80端口启动的http服务

![image-20251016202431131](LazySysAdmin靶场/image-20251016202431131.png)

使用dirsearch进行目录扫描寻找漏洞

![image-20251016202659922](LazySysAdmin靶场/image-20251016202659922.png)

发现部分可访问路径逐一访问

其中重点观察wordpress和phpmyadmin这俩个服务

由于曾经使用的wordpress搭建的博客经常收到一些人的攻击，了解过一点知识先从woredpress下手

# 二、进行测试

![image-20251016210407952](LazySysAdmin靶场/image-20251016210407952.png)

在wordpress页面提示name为togie猜测可能是用户名，经过爆破后未成功，再测试phpmyadmin也未成功

使用ai进行测试，使用的是kali_mcp生成了下方的评估报告

![image-20251016210537431](LazySysAdmin靶场/image-20251016210537431.png)

# 

还有开启了samba服务进行测试

使用smbclient //192.168.103.14/share$连接到服务

![image-20251016211508101](LazySysAdmin靶场/image-20251016211508101.png)

再使用get下载下来数据库配置的文件

![image-20251016211640259](LazySysAdmin靶场/image-20251016211640259.png)

发现数据库账号和密码

Admin/TogieMYSQL12345^^

var/lib/mysql-files/

![image-20251016214526519](LazySysAdmin靶场/image-20251016214526519.png)

登录wordpress后台上传插件

内容为

![image-20251016214748020](LazySysAdmin靶场/image-20251016214748020.png)

将其压缩后上传

![image-20251016214809475](LazySysAdmin靶场/image-20251016214809475.png)

![image-20251016214715255](LazySysAdmin靶场/image-20251016214715255.png)

![image-20251016214847852](LazySysAdmin靶场/image-20251016214847852.png)

成功拿到shell

# 总结

本靶机考察了samba服务，关键点在于能否获取账号密码。
