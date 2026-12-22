# Releasing type-ahk

English · [中文](release.zh.md)

The first release was `0.0.1`. Each release increments only the patch number by one. GitHub Actions takes the package version from the `v0.0.N` tag.

## Publish a patch

Run from a tested, pushed main checkout. The checks require matching npm and Git versions and the same local and remote commit. The workflow sets the package version during packing. Leave the tracked package.json unchanged.

```sh
git fetch origin main --tags &&
current=$(pnpm view type-ahk version) &&
test "v$current" = "$(git tag --list 'v0.0.*' --sort=-v:refname | head -1)" &&
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" &&
version="0.0.$((${current##*.} + 1))" &&
git tag -a "v$version" HEAD -m "Release $version" &&
git push origin "refs/tags/v$version"
```

The tag triggers compiler and Windows acceptance tests. The workflow installs the packed CLI in a separate project, publishes that tarball to npm using GitHub Actions OIDC, and attaches it to the GitHub Release. A manually dispatched run performs the checks and uploads the `npm-package` artifact for inspection. [Release workflow](../.github/workflows/release.yml)

Check that the version and its provenance are visible in npm and the GitHub Release has the tarball.

```sh
pnpm view "type-ahk@$version" version dist.integrity dist.attestations --json
gh release view "v$version"
```

## Resume an interrupted release

After an accepted upload, the workflow allows about three minutes for npm to expose the new version. If verification times out, wait for `pnpm view` to return the expected version. Then use **Re-run failed jobs** on the original Actions run or run `gh run rerun <run-id> --failed`. With a matching tarball integrity, the job proceeds directly to the GitHub Release. If the integrity differs, check that the published package came from the tagged commit before proceeding.

## Restore npm trusted publishing

The project uses the trusted publisher activated by `0.0.2`. To restore the connection if it is removed, open the package's **Settings** and select **Trusted publishing** → **GitHub Actions**. Enter `phonowell` as the owner, `type-ahk` as the repository, and `release.yml` as the workflow filename. Leave the environment blank and enable **Allow npm publish**. Save the configuration when the next release is ready. npm requires the first successful workflow publish within two days of creating a connection. [npm package settings](https://www.npmjs.com/package/type-ahk/access) · [npm trusted publisher expiry](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry)

The `0.0.1` tarball was published manually to create the npm package. The `v0.0.1` workflow verified its integrity and created the GitHub Release. [First release](https://github.com/phonowell/type-ahk/releases/tag/v0.0.1)
