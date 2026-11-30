const ForkTsCheckerWebpackPlugin = require('fork-ts-checker-webpack-plugin');
const ESLintPlugin = require('eslint-webpack-plugin');

module.exports = (_env, argv) => {
    const isDevMode = argv.mode === 'development';
    const commonConfig = {
        entry: './src/index.ts',
        target: 'node',
        node: {
            __dirname: false,
        },
        devtool: 'source-map',
        externals: [/^[^\.]+/],
        module: {
            parser: {
                javascript: {
                    commonjsMagicComments: true,
                    createRequire: false,
                },
            },
            rules: [
                {
                    test: /\.tsx?$/,
                    loader: 'ts-loader',
                },
            ],
        },
        resolve: {
            extensions: ['.ts', '.tsx', '.js'],
        },
        plugins: [
            new ForkTsCheckerWebpackPlugin({}),
            new ESLintPlugin({
                files: ['src/**/*.ts', 'test/**/*.ts'],
                fix: isDevMode,
            }),
        ],
    };

    const cjsConfig = {
        ...commonConfig,
        output: {
            path: `${__dirname}/dist/`,
            filename: isDevMode ? 'azure-functions-extensions-base.js' : 'azure-functions-extensions-base.min.js',
            libraryTarget: 'commonjs2',
        },
    };

    const esmConfig = {
        ...commonConfig,
        experiments: { outputModule: true },
        module: {
            ...commonConfig.module,
            rules: [
                {
                    test: /\.tsx?$/,
                    loader: 'ts-loader',
                    options: {
                        transpileOnly: true,
                        compilerOptions: { module: 'esnext' },
                    },
                },
            ],
        },
        output: {
            path: `${__dirname}/dist/`,
            filename: isDevMode ? 'azure-functions-extensions-base.mjs' : 'azure-functions-extensions-base.min.mjs',
            library: { type: 'module' },
        },
    };

    return [cjsConfig, esmConfig];
};
