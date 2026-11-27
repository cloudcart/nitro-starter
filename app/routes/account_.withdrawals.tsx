import {redirect} from 'react-router';

/** /account/withdrawals — the classic storefront's list of the customer's returns: the account's returns here (301). */
export function loader() {
  throw redirect('/account/returns', 301);
}
