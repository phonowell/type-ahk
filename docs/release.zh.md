# 发布 type-ahk

[English](release.md) · 中文

首个版本是 `0.0.1`。后续每次发布只将补丁号加一。GitHub Actions 从 `v0.0.N` 标签读取包版本。

## 发布补丁版本

先检查 npm 上的当前版本和发布标签，再给要发布的提交打标签。以下命令以 `0.0.2` 之后发布 `0.0.3` 为例。

```sh
pnpm view type-ahk version
git fetch origin main --tags
git tag -a v0.0.3 origin/main -m 'Release 0.0.3'
git push origin refs/tags/v0.0.3
```

推送标签会触发编译器测试和 Windows 验收。工作流在独立项目中安装并检查打包后的 CLI，使用 GitHub Actions OIDC 将同一个压缩包发布到 npm，再附加到 GitHub Release。手动触发工作流时，工作流会执行检查并上传 `npm-package` 构建产物供查验。 [发布工作流](../.github/workflows/release.yml)

确认在 npm 上可以查到版本及其来源证明，并且 GitHub Release 附有压缩包。

```sh
pnpm view type-ahk@0.0.3 version dist.integrity dist.attestations --json
gh release view v0.0.3
```

## 恢复中断的发布

npm 接受上传后，工作流会等待约三分钟，直到新版本可从公共仓库查询。如果验证超时，等 `pnpm view` 能查到预期版本后，在原 Actions 运行中选择 **Re-run failed jobs**，或运行 `gh run rerun <run-id> --failed`。如果 npm 上的包与待发布压缩包的完整性摘要一致，工作流会直接完成 GitHub Release。若摘要不同，先核对 npm 上的包是否由标签对应的提交构建。

## 恢复 npm 可信发布

项目使用由 `0.0.2` 激活的可信发布配置。如果连接被删除，在 npm 包的 **Settings** 中进入 **Trusted publishing**，选择 **GitHub Actions**。所有者填 `phonowell`，仓库填 `type-ahk`，工作流文件填 `release.yml`。环境留空，启用 **Allow npm publish**。在下一个版本准备就绪时保存配置。npm 要求新建连接后两天内完成首次工作流发布。 [npm 包设置](https://www.npmjs.com/package/type-ahk/access) · [可信发布配置的有效期](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry)

`0.0.1` 的压缩包通过手动发布创建了 npm 包。随后 `v0.0.1` 工作流验证了包的完整性，并创建 GitHub Release。 [首个版本](https://github.com/phonowell/type-ahk/releases/tag/v0.0.1)
