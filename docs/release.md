# Releasing type-ahk

The first release is `0.0.1`. Each release increments the patch number. The Git tag determines the published version.

```sh
git tag v0.0.2
git push origin v0.0.2
```

The release workflow runs the compiler and Windows acceptance jobs and installs the packed CLI in a separate project. It publishes the tested tarball to the public npm registry and attaches it to the GitHub Release. A manually dispatched Release run checks the same build and makes its tarball available as an artifact.

## First publication

The npm package must exist before configuring a trusted publisher. Dispatch the Release workflow and download the `npm-package` artifact from its successful run. Publish its `type-ahk-0.0.1.tgz` once with your npm account. Use the npm CLI to share that login with the trust configuration command.

```sh
npm login --registry=https://registry.npmjs.org
npm publish ./type-ahk-0.0.1.tgz --access public --registry=https://registry.npmjs.org
npm trust github type-ahk --repo phonowell/type-ahk --file release.yml --allow-publish
```

The trust can also be configured in the package's [npm settings](https://www.npmjs.com/package/type-ahk/access) under Trusted publishing. Select GitHub Actions and enter owner `phonowell`, repository `type-ahk` and workflow `release.yml`. Enable direct publishing.

Push `v0.0.1` on the commit used for the first tarball. The release workflow verifies the registry's tarball integrity before creating a GitHub Release for an already published version. Later tags publish through GitHub Actions using npm trusted publishing. [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/)
