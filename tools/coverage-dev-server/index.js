// The Angular dev server with code coverage turned on.
//
// `ng serve` has no option to instrument the app, so this wraps it: an esbuild
// plugin adds Istanbul counters to the scripts of the app once Angular has
// compiled them. The browser then fills in `window.__coverage__`, which twd-cli
// reads after the tests. The source maps take the numbers back to the .ts and
// .html files.
const { createBuilder } = require('@angular-devkit/architect');
const { executeDevServerBuilder } = require('@angular/build');
const { createInstrumenter } = require('istanbul-lib-instrument');

const istanbulPlugin = {
  name: 'istanbul',
  setup(build) {
    // The same plugin also receives the global styles and polyfills builds.
    build.onEnd((result) => {
      const files = result.outputFiles ?? [];
      const instrumenter = createInstrumenter({ esModules: true, compact: false });

      for (const file of files) {
        const map = files.find(({ path }) => path === `${file.path}.map`);
        if (!file.path.endsWith('.js') || !map) continue;

        const code = instrumenter.instrumentSync(file.text, file.path, JSON.parse(map.text));
        file.contents = new TextEncoder().encode(code);
      }
    });
  },
};

module.exports = createBuilder((options, context) =>
  executeDevServerBuilder(options, context, { buildPlugins: [istanbulPlugin] }),
);
