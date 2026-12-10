---
title: "达林顿复合管的等效输入电阻"
published: 2026-11-28
description: "从两级基极电流和输入电压推导等效 rbe，判断 1＋β 取哪一级。"
category: 模电
tags: ["数模电", "基本放大电路", "达林顿管", "微变等效电路"]
draft: false
lang: zh-CN
---

[数模电归档 · 模电 · 基本放大电路](/blog/circuits/#basic-amplifiers)

## 先找电流关系

![达林顿接线图。T₁ 的发射极直接接到 T₂ 的基极，两管集电极并接。蓝色箭头分别标示前管和后管的基极电流。](/images/posts/circuit-diagrams/darlington-connections.svg)

同型达林顿管中，$T_1$ 的发射极直接接 $T_2$ 的基极，两管集电极相连。两管工作在放大区，连接点无其他交流支路时，

$$
i_{b2}=i_{e1}=(1+\beta_1)i_{b1}.
$$

从 $T_1$ 的基极看向 $T_2$ 的发射极，端口小信号电压是两个基极—发射极电压之和。用端口电压除以输入电流，

$$
r_{be,\mathrm{eq}}
=\frac{i_{b1}r_{be1}+i_{b2}r_{be2}}{i_{b1}}
=\boxed{r_{be1}+(1+\beta_1)r_{be2}}.
$$

**倍数取前管的 $1+\beta_1$**，因为它描述的是 $i_{b2}/i_{b1}$。只有在 $r_{be1}\ll(1+\beta_1)r_{be2}$ 时，才可略去第一项。计算整个放大电路的输入电阻时，还要按实际连接处理偏置电阻和发射极外接负载。

## 顺手记两个量

- 两支集电极电流相加，$\beta_{\mathrm{eq}}=\beta_1+\beta_2+\beta_1\beta_2$。两管 $\beta$ 都很大时，可近似为 $\beta_1\beta_2$。
- 室温下可估算单管 $r_{be}\approx r_{bb'}+(1+\beta)(26\,\mathrm{mV})/I_{EQ}$。估算直流工作点时，两只硅管的 $U_{BE}$ 相加，粗估约 $1.4\,\mathrm V$。

教材参考：[堵国梁、吴建辉等《模拟电子电路基础》](https://www.icourse163.org/course/SEU-1001752360)。
