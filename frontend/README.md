# Pulse Bank frontend

One Angular application now serves both Pulse Bank client experiences:

- private clients use the personal financial overview and transaction flows;
- company clients use the Nivo AG account and anomaly-review workspace;
- `/login` selects the client type and protects the corresponding routes.

The current login is a demo client selector backed by session storage. Replace
it with the bank identity provider and server-issued roles before production.

## Development server

Run the services in separate terminals:

```bash
# Private-client API
cd backend-java
mvn spring-boot:run

# Company anomaly API
cd backend-company
source .venv/bin/activate
uvicorn app.main:app --reload --port 8001

# Shared Angular frontend
cd frontend
pnpm start
```

Open `http://localhost:4200/login`. The Angular proxy sends private API calls
to port `8080` and company anomaly calls to port `8001`.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
