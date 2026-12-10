---
title: "两级权电阻 DAC 的公式推导"
published: 2026-11-28
description: "把低四位化成戴维南等效源，从位权衰减推导串联电阻 8R 和输出电压。"
category: 数电
tags: ["数模电", "数模转换", "DAC", "权电阻网络"]
draft: false
lang: zh-CN
---

[数模电归档 · 数电 · 数模转换](/blog/circuits/#digital-to-analog)

## 电阻和位权怎么对应

以 8 位反相求和型 DAC 为例，开关把各支路接至 $d_iV_{\mathrm{REF}}$，其中 $d_i\in\{0,1\}$。每组内部按位权从高到低接 $R,2R,4R,8R$。

![8 位两级权电阻网络。低四位汇合到 A 点，经 8R 接至 B 点。高四位直接汇合到 B 点，B 点接反相求和运放输入。](/images/posts/circuit-diagrams/two-stage-dac-network.svg)

| 组别 | 接 $R$、$2R$、$4R$、$8R$ 的位 | 支路汇合点 |
| --- | --- | --- |
| 高四位 | $d_7,d_6,d_5,d_4$ | 运放反相端 B，虚地 |
| 低四位 | $d_3,d_2,d_1,d_0$ | 节点 A，经 $R_s$ 接到 B |

这样可把权电阻的最大与最小阻值之比从 $128:1$ 降到 $8:1$。

## 为什么两级之间取 $R_s=8R$

先断开 $R_s$，对低四位做戴维南等效。各理想电压源置零后，四个电阻并联。用节点电压法求 A 点的开路电压，得到

$$
R_{\mathrm{eq}}=R\parallel2R\parallel4R\parallel8R=\frac{8R}{15},
\qquad
U_{\mathrm{eq}}=\frac{V_{\mathrm{REF}}}{15}(8d_3+4d_2+2d_1+d_0).
$$

若 A 点直接接虚地，低位组电流为 $U_{\mathrm{eq}}/R_{\mathrm{eq}}$。接上 $R_s$ 后，电流变成 $U_{\mathrm{eq}}/(R_s+R_{\mathrm{eq}})$。高、低位组中接相同阻值的对应位相差四位，例如 $d_7$ 和 $d_3$，因此低位组电流要衰减至原来的 $1/16$。

$$
\frac{R_{\mathrm{eq}}}{R_s+R_{\mathrm{eq}}}=\frac1{16}
\quad\Longrightarrow\quad
R_s=15R_{\mathrm{eq}}=\boxed{8R}.
$$

## 合并两组电流求输出

$$
\begin{aligned}
I_H&=\frac{V_{\mathrm{REF}}}{8R}(8d_7+4d_6+2d_5+d_4),\\
I_L&=\frac{V_{\mathrm{REF}}}{128R}(8d_3+4d_2+2d_1+d_0),\\
u_o&=-R_f(I_H+I_L)
=-\frac{R_fV_{\mathrm{REF}}}{128R}\sum_{i=0}^{7}2^id_i.
\end{aligned}
$$

取反馈电阻 $R_f=R/2$，则 $u_o=-V_{\mathrm{REF}}D/256$，其中 $D=\sum_{i=0}^{7}2^id_i$。

对这种接法，低位组若有 $n$ 位，支路阻值从 $R$ 到 $2^{n-1}R$，则 $R_{\mathrm{eq}}=2^{n-1}R/(2^n-1)$。由低位组衰减至 $1/2^n$ 可得 **$R_s=2^{n-1}R$，恰好等于低位组最大的权电阻**。

参考资料：[康华光《电子技术基础 数字部分》](https://www.hep.com.cn/book/show/a5d39c5c-3d49-487c-9ce2-f0f972ed8db2) · [《两种权电阻网络 DAC 等价性证明》](https://m.fx361.com/news/2011/0816/20124350.html)。
