# 工单中心（eflow）前端接入

工单相关页面已切换为对接独立部署的 eflow（工单流程编排）服务，页面来自上游 `Duke1616/ecmdb-web` 的
`pages/ticket/*`，并适配到本项目的登录、权限、用户与执行单元接口。

## 目录

| 目录 | 说明 |
|---|---|
| `src/pages/ticket/` | 工单页面：提交工单、工单管理（审批/驳回/转签/撤销/评价）、模板管理（含执行单元路由）、流程管理（flowx 画布、驳回策略）、自动化任务历史 |
| `src/api/ticket/` | eflow 接口，统一走 `API_SERVICE.TICKET`（`/api/ticket/*`） |
| `src/ticket-kit/` | 工单页面依赖的上游公共组件与兼容层，**与本项目原有的 `src/common` 相互隔离**，不影响 CMDB、告警、任务等现有页面 |

### ticket-kit 兼容层（shim）

| 文件 | 适配内容 |
|---|---|
| `ticket-kit/common/utils/service.ts` | 复用本项目请求实例与登录凭证；`API_SERVICE` 增加 `TICKET`，`IAM` 指向 ECMDB；单租户不发送租户头 |
| `ticket-kit/pinia/stores/user.ts` | 委托本项目用户 store：当前用户、按用户名解析用户；`isAdmin` = 拥有 admin 角色；`permissions` = 当前路由菜单配置的按钮权限（`meta.buttons`） |
| `ticket-kit/api/iam/*` | 用户、部门改调 ECMDB 接口并转换为 IAM 结构 |
| `ticket-kit/api/task/runner`、`codebook` | 执行单元、代码模板改调 ECMDB（`codebook_uid` 与数字 ID 换算）；代码模板选择器改为扁平列表 |
| `ticket-kit/api/alert/oncall` | "值班人"审批规则使用 ECMDB 排班（rota） |
| `ticket-kit/api/alert/team` | 本部署不接入 ealert，团队与群聊返回空数据 |
| `ticket-kit/sse/etask/manager` | 执行日志实时流指向 ecmdb-task `/api/task/manager/executions/{id}/logs/stream` |

> 升级上游工单页面时：重新运行移植脚本覆盖 `pages/ticket`、`api/ticket` 与 `ticket-kit`（兼容层文件除外），再执行 `pnpm type-check`。

## 菜单配置（ECMDB → 菜单管理）

本项目路由由 ECMDB 菜单动态生成，组件路径填写 `/pages/...`：

| 菜单 | 路由 path | 组件 |
|---|---|---|
| 提交工单 | `start` | `/pages/ticket/start/index.vue` |
| 工单管理 | `list` | `/pages/ticket/manager/index.vue` |
| 模板管理 | `template` | `/pages/ticket/template/index.vue` |
| 流程管理 | `workflow` | `/pages/ticket/workflow/index.vue` |
| 自动化任务 | `history` | `/pages/ticket/task-history/index.vue` |

- 管理员（admin 角色）可见全部按钮；普通用户的按钮权限在菜单的"按钮"中配置，权限码与页面中
  `AuthButton` / `hasPermission` 使用的码一致（见 `src/ticket-kit/common/auth/capability.ts`）。
- 普通用户访问 eflow 接口还需要在 ECMDB 权限策略中放行对应接口（服务名 `ticket`）。

## 环境与代理

- `.env`：`VITE_TICKET_API_PREFIX = 'ticket'`、`VITE_TICKET_API = 127.0.0.1:8005`
- 开发代理（`vite.config.ts`）与 `deploy/nginx.conf`：`/api/ticket/*` → eflow `/api/*`；
  `/api/task/*` → ecmdb-task（执行日志 SSE 需关闭缓冲）

## 旧页面

旧的工单页面（`src/views/order`、`src/views/process/*`）与 ECMDB 旧接口保留不动，菜单切换到新页面并验证后再删除。
