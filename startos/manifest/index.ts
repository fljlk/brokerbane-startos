import { setupManifest } from '@start9labs/start-sdk'
import { long, short } from './i18n'

export const manifest = setupManifest({
  id: 'brokerbane',
  title: 'brokerbane',
  license: 'MIT',
  packageRepo: 'https://github.com/fljlk/brokerbane-startos',
  upstreamRepo: 'https://github.com/fljlk/brokerbane',
  marketingUrl: 'https://github.com/fljlk/brokerbane',
  donationUrl: null,
  description: { short, long },
  volumes: ['main', 'startos'],
  images: {
    // Upstream publishes no image: build its own Dockerfile from the pinned
    // submodule (UPDATING.md).
    brokerbane: {
      source: {
        dockerBuild: {
          workdir: './upstream-project',
        },
      },
      arch: ['x86_64', 'aarch64'],
    },
  },
})
