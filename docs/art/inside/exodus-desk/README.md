# Exodus 交互工作区

网站与独立阅读页共用 `src/assets/projects/exodus/workbench.bin`。主站在打开 Exodus 时加载，独立文件把资源内嵌。资产是 gzip 压缩的 HTML，使用 .bin 避免服务器解压两次。由 `src/atelier/exodus/Room.tsx` 在仅授予脚本权限的 iframe 里挂载。

## 同步 Bot 和工作区

当前构建的 Exodus 提交见 [revision.txt](./revision.txt)。演示使用指定提交中的正式 Web 组件和 Bot 头像资源。网站不会自行读取开发分支。以后更新 Bot 时，选定要展示的源码版本，先在 Exodus 根目录按其锁文件安装 Web 依赖。

```sh
corepack pnpm --filter '@exodus/web...' install --frozen-lockfile --ignore-scripts
```

回到 tdwhere 根目录，用同一个工作区重建。下方路径换成该 Exodus 仓库的实际路径。已经装好依赖时直接执行第一行即可更新网站资源。

```sh
npm run sync:exodus -- /path/to/Exodus
npm run build
mkdir -p /workspace/Exodus13
node docs/art/inside/build.mjs --rest /workspace/Exodus13/Home.html --exodus
OUT=/workspace/Exodus13 node docs/art/inside/exodus.mjs
```

使用 Node 24。同步脚本读取本地工作树，包含尚未提交的修改，revision.txt 只记录 HEAD。需要可复现版本时使用干净的提交。脚本在 apps/web 下临时构建，结束时清理，不修改 Exodus 源文件。遇到上游接口或样例变动，先核对 portfolio.tsx 中的属性和 portfolio.mjs 中的只读数据绑定。构建或标记校验失败时保留已有资产。升级后仍须检查头像、消息、事项和文件浏览器。

## 雨声与词语回忆

三个独立工作区展示同一篇虚构论文的三个阶段。research.ts 提供本地中英文数据，包括八组模拟分数。安静条件均值 8，雨声条件均值 9，五人上升、两人下降、一人不变。实验顺序固定，因此无法从样例得出雨声能改善记忆的结论。

| 场景 | 打开方式 | 验收 |
| --- | --- | --- |
| Mira 与分支 | 点击「先听雨声会怎样？」的「打开分支」 | 在原生分支里看到两轮问答与分组表。返回主对话再打开分支时保留进度，分组表不会写入主对话 |
| Worker | 展开委派记录，分别点两个任务名 | 每个任务首次打开才从排队转为执行。详情内有两步工具记录，可展开查看输出。任务结束后 Mira 在主对话中回复，两项完成后再给出摘要改写。停止任务不会产生成功回报 |
| 事项 | 打开工作台中的事项 | 能从事项列表打开详情 |
| Ren 与审批 | 在文件树切换记录、CSV 与 Python 源文件，再点审批卡片 | 拒绝后仅显示取消。允许一次后在原生时间线依次看到命令执行、可展开的输出和 Ren 的流式回复。回复结束后文件树中出现 summary.md，宽屏工作台展开时自动打开。全程使用模拟数据，不运行系统命令 |
| 论文讨论 | 在群聊旁边展开或收起文件树 | 能在手稿、八组配对记录与实验方案之间切换，不能进入编辑模式 |

## 接入边界

portfolio.tsx 直接挂载 Exodus 首页路由使用的 ExodusAppWorkspace。它注册原生视图、加载工作区会话、联系人、会话时间线、输入区、事项和文件浏览器。起始布局通过 defaultSpaceStore 指定。左栏沿用 Exodus 的默认展开偏好和原生切换按钮。每个演示按实际嵌入宽度给导航和中栏留出空间，再从产品视图清单读取右栏所需的最小宽度与首选宽度。放不下时先收起右侧工作台。访客主动打开宽文档后，如果三栏无法并排，产品会切换到紧凑导航。工作区宽度不足时，用产品右上角的工作台按钮打开资源区。标题栏使用 Exodus 的 LinuxWindowControls 和 DesktopWindowControls。windowHost.ts 只对接这组按钮，其他平台接口沿用网页模式。最小化保留窗口状态，最大化铺满阅读视口，关闭会卸载该演示，重新打开回到初始数据。

research.ts 提供模拟领域状态、会话查询、分支及任务锚点、事项和文件数据。时间线使用上游测试工具构造消息记录。分支、Worker 和审批由正式客户端的投影逻辑渲染。portfolio.mjs 在构建时替换指定的数据读取和命令接口，禁用布局上传，将代码高亮和 CSV 阅读所需的 Web Worker 打入离线文件。每个线程有独立的本地回放状态。会话查询和实时投影共用消息标识。Worker 子线程的命令来自 turnItems，执行状态和结果通过 workItems、workAttempts 与 workDeliveries 提供给正式客户端。两个任务可并行，Mira 按结果到达顺序回复。切换视图不重启任务。禁止引用 gallery。文件体积约 18 MB，三个沙箱共享一次解压，后两段接近视口才挂载。

这里不启动登录、设备配对、模型服务、文件系统、远程连接或后台任务。Composer 使用普通会话的原生布局，模型名 GPT-6.3 Astra 和推理强度 high 由原生模型选择器展示，不连接模型服务。memory.js 将输入框设为只读，拦截回车发送、粘贴、附件、语音和表单提交。模拟会话的 canSend 只用于本地界面，没有发送服务。沙箱与内容安全策略限制网络访问。未接入的设置及外部工具入口不作为演示路径。三个实例不共享决策，刷新页面或切换语言会重置。产品及字体许可随文档内嵌。

## 回归检查

生产构建后运行 npm run preview，再运行 node scripts/e2e-smoke.mjs 检查站点路由、原生输入框的只读状态、拒绝审批且未生成结果。上面的 exodus.mjs 检查从首页穿过夜车后打开事项、分支、Worker、允许审批、查看结果和切换手稿。同步新版本时还要核对手机的工作台开合和内嵌 CSV 及 Python 文件阅读。抽查源码升级后的绑定，确保未把真实用户数据或服务地址打包。
