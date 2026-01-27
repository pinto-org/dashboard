import React from 'react';
import type { NextPage } from 'next';
import Page from '../components/layout/Page';
import ViewFunctionCaller from '../components/ViewFunctionCaller';

const Caller: NextPage = () => {
  return (
    <Page>
      <ViewFunctionCaller />
    </Page>
  );
};

export default Caller;
