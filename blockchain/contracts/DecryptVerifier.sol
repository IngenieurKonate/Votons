// SPDX-License-Identifier: GPL-3.0
/*
    Copyright 2021 0KIMS association.

    This file is generated with [snarkJS](https://github.com/iden3/snarkjs).

    snarkJS is a free software: you can redistribute it and/or modify it
    under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    snarkJS is distributed in the hope that it will be useful, but WITHOUT
    ANY WARRANTY; without even the implied warranty of MERCHANTABILITY
    or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public
    License for more details.

    You should have received a copy of the GNU General Public License
    along with snarkJS. If not, see <https://www.gnu.org/licenses/>.
*/

pragma solidity >=0.7.0 <0.9.0;

contract DecryptVerifier {
    // Scalar field size
    uint256 constant r    = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    // Base field size
    uint256 constant q   = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    // Verification Key data
    uint256 constant alphax  = 16428432848801857252194528405604668803277877773566238944394625302971855135431;
    uint256 constant alphay  = 16846502678714586896801519656441059708016666274385668027902869494772365009666;
    uint256 constant betax1  = 3182164110458002340215786955198810119980427837186618912744689678939861918171;
    uint256 constant betax2  = 16348171800823588416173124589066524623406261996681292662100840445103873053252;
    uint256 constant betay1  = 4920802715848186258981584729175884379674325733638798907835771393452862684714;
    uint256 constant betay2  = 19687132236965066906216944365591810874384658708175106803089633851114028275753;
    uint256 constant gammax1 = 11559732032986387107991004021392285783925812861821192530917403151452391805634;
    uint256 constant gammax2 = 10857046999023057135944570762232829481370756359578518086990519993285655852781;
    uint256 constant gammay1 = 4082367875863433681332203403145435568316851327593401208105741076214120093531;
    uint256 constant gammay2 = 8495653923123431417604973247489272438418190587263600148770280649306958101930;
    uint256 constant deltax1 = 14596025073636433742041149151398728572443512197087589203032684408373342488871;
    uint256 constant deltax2 = 20163459324486951252338943997891931214277669108931308373724482042602915315909;
    uint256 constant deltay1 = 20809733163887121207928409858680188046195725067384669441729708589920589681784;
    uint256 constant deltay2 = 16036956012287098874011754119512227503307824457905059920300590039485469760349;

    
    uint256 constant IC0x = 16861192782114273667538244756517242737816301444845787781694430752779530463770;
    uint256 constant IC0y = 16665511037076516790734976516713456753804188348431234000408501251035940133385;
    
    uint256 constant IC1x = 10298051588851562750573639237546060594705849017598108480481948291081780300684;
    uint256 constant IC1y = 20763088769084716883525200207033790778108737133031632236526086752518850500666;
    
    uint256 constant IC2x = 14794660637676870619915921394719006771983342123781092509239735228229272545532;
    uint256 constant IC2y = 6341952439307216774156973294178865794521119597447760399395141134796110239030;
    
    uint256 constant IC3x = 5257211980913210240914337529396954754743859390946099876697740082066752577542;
    uint256 constant IC3y = 788940046645477941063538965732876576260611392455359752270659039738181228569;
    
    uint256 constant IC4x = 13051338777544987237058984690722321742485327132026852736144632295512569035783;
    uint256 constant IC4y = 12051358360048308468538155631999717309678452302016862896856967411117396081156;
    
    uint256 constant IC5x = 8566322125752354120476211646240752803791527804399832722292601761192435623191;
    uint256 constant IC5y = 4675572919426110019462913425454150043211416018597168846592392570040041086300;
    
    uint256 constant IC6x = 15829987432937705771880247293146334657638064051024137847900814259967538688354;
    uint256 constant IC6y = 9742286610326577027932647678312374355345417702155984769251073693548974953872;
    
    uint256 constant IC7x = 4973536680630274955065617971853175480667537272178136493361820015069040923266;
    uint256 constant IC7y = 8937133516759135056478801971765761515172221336685644596940168420095960548816;
    
    uint256 constant IC8x = 8133574101498352603520575630370030584826138252616336018932435274479781964871;
    uint256 constant IC8y = 20703444510264361358832701687083726306144582332876694948143893371092099163836;
    
    uint256 constant IC9x = 18124366294588296884827626221373515988092619969513798075162185896724634338852;
    uint256 constant IC9y = 11667031965417261983512138799685661691144333507205573521756691447931765230242;
    
    uint256 constant IC10x = 19369810309077600679589378312195466924965791671333877583632957910067088776340;
    uint256 constant IC10y = 15001454319035809040589298474168485600099548512999531307933396146211467718037;
    
    uint256 constant IC11x = 18807768515009117853527860747722121863094121539136015276317769920854085157333;
    uint256 constant IC11y = 10065813642878631230369000867487696198803349822098227965718539870006514591845;
    
    uint256 constant IC12x = 1669094749443972782534381100223359950418303453622561334119062135971089242905;
    uint256 constant IC12y = 12246917598152685686503477069762892093380074280722727158870928616446739906871;
    
    uint256 constant IC13x = 15959616850566670944210811878556126541906482353891148913155812010216723828020;
    uint256 constant IC13y = 17469730697594133130679745124333143700838057086519779895161120043672074730609;
    
    uint256 constant IC14x = 8555224815183618714806311061868859783808296732604873293030369526282993500991;
    uint256 constant IC14y = 14723267591585543235534568029967190171185193800176618249927403176929409800607;
    
    uint256 constant IC15x = 6239455260756923880522842607245620879868001087598309481830809282108580266478;
    uint256 constant IC15y = 1349554040508935783594480304911457996324552217962074315979607241531188421231;
    
    uint256 constant IC16x = 15691608321791932865473210814877727339282735722961519522988410720672302311078;
    uint256 constant IC16y = 20536392763475856641730475361674795381838892659243243197235463501923208682014;
    
    uint256 constant IC17x = 14007694738845375573327801026810637714816816688331226206875254781532086870854;
    uint256 constant IC17y = 18316313074456483232804415382748489137889720288174849044936755267326333188425;
    
    uint256 constant IC18x = 5779213888962643470304499640765292015768495092743824325198447368455128058570;
    uint256 constant IC18y = 20533392932178722677188024895121972107306370166245225588448679736166407701546;
    
    uint256 constant IC19x = 14365465118658811417480962922961302781066177833230997824830304428496814091;
    uint256 constant IC19y = 16028416024708270963394798535154316054641051051091165780287525878463444601115;
    
    uint256 constant IC20x = 9793154525738295973256318298685296872500233788911825084543460264062236569416;
    uint256 constant IC20y = 9697492665053708628275634936727821888127292873621552849312904428598075621149;
    
    uint256 constant IC21x = 13051734920108486169302438678752250680623054046336863796926690745103300791462;
    uint256 constant IC21y = 3199534403929996316232874862606289005313240970651035674895263650082073152160;
    
    uint256 constant IC22x = 12701278483065741616944701850689854687721832449083702214009117944862186520175;
    uint256 constant IC22y = 66362896074106121565956769693398719931376437330168140313003243471140371743;
    
    uint256 constant IC23x = 7407992704547471494415162163383538052219888554735224395685795278433313760721;
    uint256 constant IC23y = 14963752621590664922567829308304015865648615012879415472138960842537248886201;
    
    uint256 constant IC24x = 16855362127911301780662503266824145710861977734524455520405107941818682093499;
    uint256 constant IC24y = 9386078676008704163895717751844831757979704193412319912045039677617052631204;
    
    uint256 constant IC25x = 9601432588427099598139146792643637652186660013836991793680083348173244616439;
    uint256 constant IC25y = 12396576556554824230368835397410224929349640544864232228280636768528501235169;
    
    uint256 constant IC26x = 9368145256825130947149319464775862539639025706807441538699332516483345841791;
    uint256 constant IC26y = 278613402429016297767493543488039553764700286252784820021535704383291946519;
    
    uint256 constant IC27x = 21573255015699040683067880993332504626818627047408199884858142569156282961893;
    uint256 constant IC27y = 13381424311911378419892860697907358057811578852377630060121412265692098659266;
    
    uint256 constant IC28x = 9645208560533325638614542863082393902528591340058402586129367736629396757694;
    uint256 constant IC28y = 3923370113638091917259005665033122116056423421138961600347520074147572827280;
    
    uint256 constant IC29x = 17202474667867771706304276438132373406303092922910076940643303874761940541153;
    uint256 constant IC29y = 11173784001814175136556368030229981231448800932433610449594412044543530183033;
    
    uint256 constant IC30x = 3351718315551718059360179759092164327674237022768290723385483142671206546344;
    uint256 constant IC30y = 21293695769073625541550272845551179593395137768123418235367563378615867648613;
    
    uint256 constant IC31x = 1537462438686037414204759810153216899095214740842301628214132518940918995201;
    uint256 constant IC31y = 10767660835117166423380876596837049331717078550692334353398871380383468053284;
    
    uint256 constant IC32x = 9620492994524706633576568361653216015929615736170501372396520894829658616322;
    uint256 constant IC32y = 317477739544314110257738456932953133364607524496471878008835707442213789779;
    
    uint256 constant IC33x = 5304353174637915187317756611813478402218999792277776851634408513915931719727;
    uint256 constant IC33y = 5965756780042742268177117000871587383628000200317448093534997814835316641643;
    
    uint256 constant IC34x = 18321294370669804570413564060788596550297190443303792292246264673547055451115;
    uint256 constant IC34y = 454589867509778763722409091949567018032650040396110581761606038607793314395;
    
    uint256 constant IC35x = 20714885472104391698782517231220330213547014035600099104567564157961994930154;
    uint256 constant IC35y = 4274382580583591590327052849520126861277800290206830782929182357672889540089;
    
    uint256 constant IC36x = 8855969531646124397659250659846692015339346171610594198682972147810665249220;
    uint256 constant IC36y = 7436981232849423175411109151377118924589970777242250215321257504117371805167;
    
    uint256 constant IC37x = 9079225779034822483771516947490662363014828702148215291879088606055734695890;
    uint256 constant IC37y = 18818402291162818373750417617433623452490327101710160287342265076657786187150;
    
    uint256 constant IC38x = 2177802676390958320459893084342149615596981839744244526242063014450045630797;
    uint256 constant IC38y = 16745102800178081114676187597495233560947672173525115481259141272951903276860;
    
    uint256 constant IC39x = 12011695499527743067416753940654777251173021756642187387014535074743142762804;
    uint256 constant IC39y = 2018684151325275588480375966300796758021821835775617095794691463176121838238;
    
    uint256 constant IC40x = 2386593438988824240633600508560735258639698487244113888623588844960067960036;
    uint256 constant IC40y = 19166075451980186153551497718682095442709000339070915800135148794645592966223;
    
    uint256 constant IC41x = 9242232636862229861518475878863043945135563536355036313717821127335711989799;
    uint256 constant IC41y = 3325040742770836462745850016973365634502450361948864311298228907448871047454;
    
    uint256 constant IC42x = 15642037448554201320251239371617605271437914508594479460645223484549171381554;
    uint256 constant IC42y = 20459277292837488442315497307749260756703164821456789642811393162291669294715;
    
 
    // Memory data
    uint16 constant pVk = 0;
    uint16 constant pPairing = 128;

    uint16 constant pLastMem = 896;

    function verifyProof(uint[2] calldata _pA, uint[2][2] calldata _pB, uint[2] calldata _pC, uint[42] calldata _pubSignals) public view returns (bool) {
        assembly {
            function checkField(v) {
                if iszero(lt(v, r)) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }
            
            // G1 function to multiply a G1 value(x,y) to value in an address
            function g1_mulAccC(pR, x, y, s) {
                let success
                let mIn := mload(0x40)
                mstore(mIn, x)
                mstore(add(mIn, 32), y)
                mstore(add(mIn, 64), s)

                success := staticcall(sub(gas(), 2000), 7, mIn, 96, mIn, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }

                mstore(add(mIn, 64), mload(pR))
                mstore(add(mIn, 96), mload(add(pR, 32)))

                success := staticcall(sub(gas(), 2000), 6, mIn, 128, pR, 64)

                if iszero(success) {
                    mstore(0, 0)
                    return(0, 0x20)
                }
            }

            function checkPairing(pA, pB, pC, pubSignals, pMem) -> isOk {
                let _pPairing := add(pMem, pPairing)
                let _pVk := add(pMem, pVk)

                mstore(_pVk, IC0x)
                mstore(add(_pVk, 32), IC0y)

                // Compute the linear combination vk_x
                
                g1_mulAccC(_pVk, IC1x, IC1y, calldataload(add(pubSignals, 0)))
                
                g1_mulAccC(_pVk, IC2x, IC2y, calldataload(add(pubSignals, 32)))
                
                g1_mulAccC(_pVk, IC3x, IC3y, calldataload(add(pubSignals, 64)))
                
                g1_mulAccC(_pVk, IC4x, IC4y, calldataload(add(pubSignals, 96)))
                
                g1_mulAccC(_pVk, IC5x, IC5y, calldataload(add(pubSignals, 128)))
                
                g1_mulAccC(_pVk, IC6x, IC6y, calldataload(add(pubSignals, 160)))
                
                g1_mulAccC(_pVk, IC7x, IC7y, calldataload(add(pubSignals, 192)))
                
                g1_mulAccC(_pVk, IC8x, IC8y, calldataload(add(pubSignals, 224)))
                
                g1_mulAccC(_pVk, IC9x, IC9y, calldataload(add(pubSignals, 256)))
                
                g1_mulAccC(_pVk, IC10x, IC10y, calldataload(add(pubSignals, 288)))
                
                g1_mulAccC(_pVk, IC11x, IC11y, calldataload(add(pubSignals, 320)))
                
                g1_mulAccC(_pVk, IC12x, IC12y, calldataload(add(pubSignals, 352)))
                
                g1_mulAccC(_pVk, IC13x, IC13y, calldataload(add(pubSignals, 384)))
                
                g1_mulAccC(_pVk, IC14x, IC14y, calldataload(add(pubSignals, 416)))
                
                g1_mulAccC(_pVk, IC15x, IC15y, calldataload(add(pubSignals, 448)))
                
                g1_mulAccC(_pVk, IC16x, IC16y, calldataload(add(pubSignals, 480)))
                
                g1_mulAccC(_pVk, IC17x, IC17y, calldataload(add(pubSignals, 512)))
                
                g1_mulAccC(_pVk, IC18x, IC18y, calldataload(add(pubSignals, 544)))
                
                g1_mulAccC(_pVk, IC19x, IC19y, calldataload(add(pubSignals, 576)))
                
                g1_mulAccC(_pVk, IC20x, IC20y, calldataload(add(pubSignals, 608)))
                
                g1_mulAccC(_pVk, IC21x, IC21y, calldataload(add(pubSignals, 640)))
                
                g1_mulAccC(_pVk, IC22x, IC22y, calldataload(add(pubSignals, 672)))
                
                g1_mulAccC(_pVk, IC23x, IC23y, calldataload(add(pubSignals, 704)))
                
                g1_mulAccC(_pVk, IC24x, IC24y, calldataload(add(pubSignals, 736)))
                
                g1_mulAccC(_pVk, IC25x, IC25y, calldataload(add(pubSignals, 768)))
                
                g1_mulAccC(_pVk, IC26x, IC26y, calldataload(add(pubSignals, 800)))
                
                g1_mulAccC(_pVk, IC27x, IC27y, calldataload(add(pubSignals, 832)))
                
                g1_mulAccC(_pVk, IC28x, IC28y, calldataload(add(pubSignals, 864)))
                
                g1_mulAccC(_pVk, IC29x, IC29y, calldataload(add(pubSignals, 896)))
                
                g1_mulAccC(_pVk, IC30x, IC30y, calldataload(add(pubSignals, 928)))
                
                g1_mulAccC(_pVk, IC31x, IC31y, calldataload(add(pubSignals, 960)))
                
                g1_mulAccC(_pVk, IC32x, IC32y, calldataload(add(pubSignals, 992)))
                
                g1_mulAccC(_pVk, IC33x, IC33y, calldataload(add(pubSignals, 1024)))
                
                g1_mulAccC(_pVk, IC34x, IC34y, calldataload(add(pubSignals, 1056)))
                
                g1_mulAccC(_pVk, IC35x, IC35y, calldataload(add(pubSignals, 1088)))
                
                g1_mulAccC(_pVk, IC36x, IC36y, calldataload(add(pubSignals, 1120)))
                
                g1_mulAccC(_pVk, IC37x, IC37y, calldataload(add(pubSignals, 1152)))
                
                g1_mulAccC(_pVk, IC38x, IC38y, calldataload(add(pubSignals, 1184)))
                
                g1_mulAccC(_pVk, IC39x, IC39y, calldataload(add(pubSignals, 1216)))
                
                g1_mulAccC(_pVk, IC40x, IC40y, calldataload(add(pubSignals, 1248)))
                
                g1_mulAccC(_pVk, IC41x, IC41y, calldataload(add(pubSignals, 1280)))
                
                g1_mulAccC(_pVk, IC42x, IC42y, calldataload(add(pubSignals, 1312)))
                

                // -A
                mstore(_pPairing, calldataload(pA))
                mstore(add(_pPairing, 32), mod(sub(q, calldataload(add(pA, 32))), q))

                // B
                mstore(add(_pPairing, 64), calldataload(pB))
                mstore(add(_pPairing, 96), calldataload(add(pB, 32)))
                mstore(add(_pPairing, 128), calldataload(add(pB, 64)))
                mstore(add(_pPairing, 160), calldataload(add(pB, 96)))

                // alpha1
                mstore(add(_pPairing, 192), alphax)
                mstore(add(_pPairing, 224), alphay)

                // beta2
                mstore(add(_pPairing, 256), betax1)
                mstore(add(_pPairing, 288), betax2)
                mstore(add(_pPairing, 320), betay1)
                mstore(add(_pPairing, 352), betay2)

                // vk_x
                mstore(add(_pPairing, 384), mload(add(pMem, pVk)))
                mstore(add(_pPairing, 416), mload(add(pMem, add(pVk, 32))))


                // gamma2
                mstore(add(_pPairing, 448), gammax1)
                mstore(add(_pPairing, 480), gammax2)
                mstore(add(_pPairing, 512), gammay1)
                mstore(add(_pPairing, 544), gammay2)

                // C
                mstore(add(_pPairing, 576), calldataload(pC))
                mstore(add(_pPairing, 608), calldataload(add(pC, 32)))

                // delta2
                mstore(add(_pPairing, 640), deltax1)
                mstore(add(_pPairing, 672), deltax2)
                mstore(add(_pPairing, 704), deltay1)
                mstore(add(_pPairing, 736), deltay2)


                let success := staticcall(sub(gas(), 2000), 8, _pPairing, 768, _pPairing, 0x20)

                isOk := and(success, mload(_pPairing))
            }

            let pMem := mload(0x40)
            mstore(0x40, add(pMem, pLastMem))

            // Validate that all evaluations ∈ F
            
            checkField(calldataload(add(_pubSignals, 0)))
            
            checkField(calldataload(add(_pubSignals, 32)))
            
            checkField(calldataload(add(_pubSignals, 64)))
            
            checkField(calldataload(add(_pubSignals, 96)))
            
            checkField(calldataload(add(_pubSignals, 128)))
            
            checkField(calldataload(add(_pubSignals, 160)))
            
            checkField(calldataload(add(_pubSignals, 192)))
            
            checkField(calldataload(add(_pubSignals, 224)))
            
            checkField(calldataload(add(_pubSignals, 256)))
            
            checkField(calldataload(add(_pubSignals, 288)))
            
            checkField(calldataload(add(_pubSignals, 320)))
            
            checkField(calldataload(add(_pubSignals, 352)))
            
            checkField(calldataload(add(_pubSignals, 384)))
            
            checkField(calldataload(add(_pubSignals, 416)))
            
            checkField(calldataload(add(_pubSignals, 448)))
            
            checkField(calldataload(add(_pubSignals, 480)))
            
            checkField(calldataload(add(_pubSignals, 512)))
            
            checkField(calldataload(add(_pubSignals, 544)))
            
            checkField(calldataload(add(_pubSignals, 576)))
            
            checkField(calldataload(add(_pubSignals, 608)))
            
            checkField(calldataload(add(_pubSignals, 640)))
            
            checkField(calldataload(add(_pubSignals, 672)))
            
            checkField(calldataload(add(_pubSignals, 704)))
            
            checkField(calldataload(add(_pubSignals, 736)))
            
            checkField(calldataload(add(_pubSignals, 768)))
            
            checkField(calldataload(add(_pubSignals, 800)))
            
            checkField(calldataload(add(_pubSignals, 832)))
            
            checkField(calldataload(add(_pubSignals, 864)))
            
            checkField(calldataload(add(_pubSignals, 896)))
            
            checkField(calldataload(add(_pubSignals, 928)))
            
            checkField(calldataload(add(_pubSignals, 960)))
            
            checkField(calldataload(add(_pubSignals, 992)))
            
            checkField(calldataload(add(_pubSignals, 1024)))
            
            checkField(calldataload(add(_pubSignals, 1056)))
            
            checkField(calldataload(add(_pubSignals, 1088)))
            
            checkField(calldataload(add(_pubSignals, 1120)))
            
            checkField(calldataload(add(_pubSignals, 1152)))
            
            checkField(calldataload(add(_pubSignals, 1184)))
            
            checkField(calldataload(add(_pubSignals, 1216)))
            
            checkField(calldataload(add(_pubSignals, 1248)))
            
            checkField(calldataload(add(_pubSignals, 1280)))
            
            checkField(calldataload(add(_pubSignals, 1312)))
            

            // Validate all evaluations
            let isValid := checkPairing(_pA, _pB, _pC, _pubSignals, pMem)

            mstore(0, isValid)
             return(0, 0x20)
         }
     }
 }
