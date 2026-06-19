#!/usr/bin/env node
// ES: Entry del app CDK. Instancia el stack de la API. EN: CDK app entry. Instantiates the API stack.
import { App } from 'aws-cdk-lib';
import { ApiStack } from '../lib/api-stack';

const app = new App();
new ApiStack(app, 'ApiStack');
app.synth();
