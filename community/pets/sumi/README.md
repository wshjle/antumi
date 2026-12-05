# 林思雨 · Lin Siyu

![林思雨的站姿](preview.png)

在项目根目录运行 `pnpm dev:lin-siyu`，进入 **设置 → Pet**，选择「林思雨」。首次使用时点「下载并使用」，应用从本目录安装资源包。要让角色出现在其他窗口上方，把运行模式切换到「独立桌面」。

林思雨直接播放十二帧完整步态。默认使用原画中的眼睛，可在「设置 → Pet → 行为 → 眼睛追踪」为她打开静止姿势的鼠标视线跟随。

![林思雨的完整步态](walk-preview.webp)

演示使用 `work/sumi-demo/` 保存测试数据。资源包符合 Antumi Format 1，解压 `sumi-1.1.0.zip` 即可取得三张透明 WebP 图集，以及包含头部、步态和眼睛坐标的 `manifest.json`。后续制作可按照[宠物创作指南](../../../docs/branding/pets/creating-your-pet.md)将清单中的 `rig` 导出为 `rig.json`。

<details>
<summary>图像生成提示词</summary>

两张图集均使用内置 ImageGen 生成。姿势图以用户提供的角色设定为参考，步态图以生成的姿势图为参考。

**姿势**

Use the attached character as the identity reference. Create a production-ready transparent anime chibi desktop companion sprite atlas, landscape 4:3 aspect, exactly FOUR evenly spaced columns by THREE evenly spaced rows, one COMPLETE isolated full-body pose centered per equal square cell, generous gutters, no clipping. Same young adult woman in every cell with very long near-black hair with bangs, broad ivory headband, pearl drop earrings, violet-gray anime eyes with visible highlights, ivory long sleeved blouse with small black ribbon bow and a short ruffled skirt, opaque black tights and simple black flats. Two-and-a-half-head-tall collectible game chibi, big head, clean fine charcoal line art, readable silhouette, muted warm cel shading. Preserve outfit and hairstyle across every pose. All face screen-right in a gentle 3/4 view with both eyes visible, never alternate direction. No text, grid lines, scenery, ground, shadow outside character, background or checkerboard. Order, left to right: ROW 1 neutral standing arms down / waiting clasping hands / busy concentrating writing in a small notebook / reviewing a small sheet of paper. ROW 2 disappointed with head lowered / smiling and waving one hand / airborne joy jump with both feet lifted and knees bent / sitting on an invisible ledge legs dangling. ROW 3 sleeping curled up eyes fully closed, hair cushions head / hanging with hands held above head, legs dangling / neutral standing duplicate / fast running stride towards right with hair swept back. Every figure complete and of same head size, including useful padding all four sides. True alpha transparency. This is a professional game asset export, no numbering.

**步态**

Use the attached game atlas as the exact character model and art-style reference, especially its upper-left standing figure. Generate a second transparent game atlas with precisely 12 WALKING frames arranged in 4 evenly spaced columns × 3 evenly spaced rows, landscape 4:3. Each square cell shows a full-body duplicate of the very same anime chibi woman walking IN PLACE towards SCREEN RIGHT, three-quarter view, same black long hair with bangs, ivory wide headband, pearl earrings, ivory long-sleeved blouse with black bow, ruffle hem, opaque charcoal tights and black flats. Generous gutters. Lock head position, scale, facial expression, outfit and torso angle across all twelve frames; subtle sway of hair ends only. Both eyes visible, match original head size, face angle and shoulder width. Ground plane same relative height in each cell. Visible alternating arm/leg swing, six phases per half step ordered row-major as film frames. Frames 1–6 show her near leg leading heel contact -> lowering weight -> passing with far knee bent -> push off -> far foot moving forward -> upcoming opposite heel strike. Frames 7–12 show far foot leading contact, then lowering, passing and pushing off, near foot moves forward and returns to the first frame. Keep one shoe on the ground. This is one smooth continuous two-step loop, not twelve idle poses. All face right. No text, floor, shadows, props, grids, backgrounds or numbering. Clean individual transparent silhouettes centered in separate square cells, minimum 10% padding on every side; maintain precisely original character art style and details. No checkerboard, true alpha background.

</details>
