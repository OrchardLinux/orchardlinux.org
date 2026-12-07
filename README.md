# orchardlinux.org

The website: Linux on iPad and iPhone, Omarchy A, the downloads, the devices and the tools.

Nothing on it about devices or releases is written by hand:

- **Devices** come from the device catalog orchard publishes for its CLI (the
  `catalog-v1` release of OrchardLinux/orchard: every board's `device.toml`,
  checked against its SHA-256). The device list, the device check and one page
  per device are generated from it.
- **News** comes from the GitHub releases of omarchy-a, orchard and tools.
- **Omarchy Icons** (`/omarchy-icons`) come from Omarchy's newest release (omacom/omarchy): its
  icon sets and themes, with each theme's icon colors worked out by that
  release's own `omarchy-theme-color` and `omarchy-theme-icon-palette`. The
  build runs them with bash, which must be version 4 or newer.

The site rebuilds on every push to main, when those repositories send a
`data-changed` dispatch, and once a day. It deploys to Cloudflare Pages.

## Work on it

```sh
npm ci
npm run dev        # http://localhost:4321
npm run check      # tests
npm run build      # into dist/
```

`ORCHARD_DATA=../orchard npm run dev` reads the device data from an orchard
checkout instead of the published catalog, and `OMARCHY_DATA=../omarchy` reads
the icons and themes from an Omarchy checkout. The designs are in
`designs/orchardlinux-website.pen` of the OrchardLinux workspace.
