import {test,expect} from '@playwright/test';
test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
async function begin(page:any){await page.goto('/#planos');await page.locator('[data-subscribe="cut-premium"]').tap();await page.getByLabel('Nome de demonstração do titular').fill('Cliente Teste');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Simular assinatura',exact:true}).tap()}
test('pagamento pendente ou recusado não libera benefícios; aprovado libera',async({page})=>{
 await begin(page);await expect(page.locator('.subscription')).toContainText('Aguardando pagamento');
 await page.getByRole('button',{name:'Continuar simulação de pagamento'}).tap();await page.getByRole('button',{name:'Simular cartão recusado'}).tap();
 await expect(page.locator('.subscription')).toContainText('Pagamento pendente');await expect(page.getByRole('link',{name:'Usar meus benefícios'})).toHaveCount(0);
 await page.getByRole('link',{name:'Agendar horário',exact:true}).tap();await page.locator('[data-date]').nth(1).tap();await page.locator('[data-time]').first().tap();await expect(page.locator('.summary')).not.toContainText('Incluído no plano');
 await page.getByRole('link',{name:'Minha assinatura'}).tap();await page.getByRole('button',{name:'Continuar simulação de pagamento'}).tap();await page.getByRole('button',{name:'Simular pagamento aprovado'}).tap();
 await expect(page.getByRole('link',{name:'Usar meus benefícios'})).toBeVisible();await expect(page.locator('tbody tr')).toHaveCount(1);
 await page.screenshot({path:'artifacts/cortevia-pagamento-cliente.png',fullPage:true});
});
test('pagamento da plataforma é independente da assinatura do cliente',async({page})=>{
 await begin(page);await page.goto('/#pagamentos');await page.getByLabel('Mensalidade para simulação (R$)').fill('99.90');await page.getByRole('button',{name:'Simular adesão da barbearia'}).tap();await page.getByRole('button',{name:'Simular pagamento aprovado'}).tap();
 const panels=page.locator('.billing-grid > section');await expect(panels.nth(0)).toContainText('Aguardando pagamento');await expect(panels.nth(1)).toContainText('Ativa · simulação');
 await page.goto('/#assinatura');await expect(page.locator('.subscription')).toContainText('Aguardando pagamento');
 await page.goto('/#pagamentos');await page.screenshot({path:'artifacts/cortevia-duas-assinaturas.png',fullPage:true});
});
test('diagnóstico deixa claro o que falta e é navegável em celular',async({page})=>{
 await page.goto('/#validacao');await expect(page.getByText('Não liberar cobranças ou dados reais ainda.')).toBeVisible();
 await expect(page.locator('.readiness-row')).toHaveCount(9);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:'artifacts/cortevia-diagnostico.png',fullPage:true});await page.getByRole('link',{name:'Avaliar os dois fluxos'}).tap();await expect(page.getByRole('heading',{name:'Duas assinaturas. Dois destinos.'})).toBeVisible();
});
